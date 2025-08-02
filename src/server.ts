import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "node:fs/promises";
import { json } from "node:stream/consumers";
const server = new McpServer({
    name: "My MCP Server",
    description: "A server for testing MCP features",
    version: "1.0.0",
    baseUrl: "http://localhost:3000",
    port: 3000,
    capabilities: {
        recourses: {

        },
        tools: {

        },
        prompts: {

        }
    }
})

server.resource("users", "users://all", {
    description: "A resource to manage users",
    title: "Users",
    mimeType: "application/json",

   
}, async uri =>{
    const users = await import("./data/users.json", { with: { type: "json" } }).then(m => m.default);


    return {
          contents: [{uri: uri.href, text: JSON.stringify(users, null, 2), mimeType: "application/json"}],
    }

});

server.resource("logs", "logs://all", {
    description: "A resource to access log files with optional filtering, formatted for easy analysis",
    title: "Logs",
    mimeType: "text/plain",
}, async uri => {
    try {
        // Parse query parameters for filtering
        const url = new URL(uri.href);
        const level = url.searchParams.get('level'); // e.g., ?level=error
        const service = url.searchParams.get('service'); // e.g., ?service=DesktopFeatureFlagsService
        const startTime = url.searchParams.get('startTime');
        const endTime = url.searchParams.get('endTime');
        const format = url.searchParams.get('format') || 'structured'; // structured, raw, or json
        
        // Read all log files from the logs directory
        const logFiles = await fs.readdir("./src/logs");
        const csvFiles = logFiles.filter(file => file.endsWith('.csv'));
        
        if (csvFiles.length === 0) {
            return {
                contents: [{
                    uri: uri.href, 
                    text: "No CSV log files found", 
                    mimeType: "text/plain"
                }],
            };
        }

        // Parse and format logs
        const parsedLogs = [];
        let totalEntries = 0;
        let errorCount = 0;
        
        for (const file of csvFiles) {
            const content = await fs.readFile(`./src/logs/${file}`, 'utf-8');
            const lines = content.split('\n').filter(line => line.trim());
            
            parsedLogs.push(`\n📁 Log File: ${file}`);
            parsedLogs.push(`📊 Total entries: ${lines.length}`);
            parsedLogs.push(''.padEnd(60, '='));
            
            for (const line of lines) {
                if (!line.trim()) continue;
                
                // Parse CSV format: timestamp; level; process;service;message;data;
                const parts = line.split(';').map(p => p.trim());
                if (parts.length < 5) continue;
                
                const [timestamp, logLevel, process, serviceAndMessage, data, empty] = parts;
                
                // Extract service and message from the combined field
                // Service is in brackets like [ServiceName], message is the rest
                const serviceMatch = serviceAndMessage.match(/^\[([^\]]+)\]\s*(.*)$/);
                const service = serviceMatch ? `[${serviceMatch[1]}]` : '';
                const message = serviceMatch ? serviceMatch[2] : serviceAndMessage;
                
                // Apply filters
                if (level && !logLevel.includes(level)) continue;
                if (service && !line.includes(service)) continue;
                if (startTime && timestamp < startTime) continue;
                if (endTime && timestamp > endTime) continue;
                
                totalEntries++;
                if (logLevel.includes('error') || message.includes('Failed') || message.includes('Error')) {
                    errorCount++;
                }
                
                // Format based on requested format
                if (format === 'structured') {
                    parsedLogs.push(`\n⏰ Time: ${timestamp}`);
                    parsedLogs.push(`📝 Level: ${logLevel}`);
                    parsedLogs.push(`🔧 Process: ${process}`);
                    parsedLogs.push(`⚙️  Service: ${service}`);
                    parsedLogs.push(`📋 Message: ${message}`);
                    if (data) parsedLogs.push(`💾 Data: ${data}`);
                    parsedLogs.push(''.padEnd(40, '-'));
                } else if (format === 'json') {
                    const logEntry = {
                        timestamp,
                        level: logLevel,
                        process,
                        service,
                        message,
                        data: data ? data : null
                    };
                    parsedLogs.push(JSON.stringify(logEntry, null, 2));
                } else {
                    // Raw format - cleaned up CSV
                    parsedLogs.push(`${timestamp} | ${logLevel} | ${process} | ${service} | ${message}${data ? ' | ' + data : ''}`);
                }
            }
            
            parsedLogs.push('\n');
        }
        
        // Add summary at the top
        const summary = [
            '📊 LOG ANALYSIS SUMMARY',
            ''.padEnd(30, '='),
            `📈 Total Log Entries: ${totalEntries}`,
            `❌ Error/Failed Entries: ${errorCount}`,
            `📂 Files Processed: ${csvFiles.length}`,
            `🎯 Format: ${format}`,
            level ? `🔍 Level Filter: ${level}` : '',
            service ? `🔍 Service Filter: ${service}` : '',
            ''.padEnd(50, '='),
            ''
        ].filter(Boolean);

        const finalOutput = [...summary, ...parsedLogs].join('\n');

        return {
            contents: [{
                uri: uri.href, 
                text: finalOutput,
                mimeType: "text/plain"
            }],
        };
    } catch (error) {
        console.error("Error reading log files:", error);
        return {
            contents: [{
                uri: uri.href, 
                text: `Error reading log files: ${error instanceof Error ? error.message : String(error)}`, 
                mimeType: "text/plain"
            }],
        };
    }
});
server.resource("user-details", new ResourceTemplate("users://{userId}/profile", {list: undefined}), {
    description: "A resource to access user details by user ID",
    title: "User Details",
    mimeType: "application/json",
}, async (uri, {userId}) =>{
    const users = await import("./data/users.json", { with: { type: "json" } }).then(m => m.default);

    const user = users.find(u => u.id === userId);

    if(!user) {
        return {
            contents: [{
                uri: uri.href,
                text: JSON.stringify({ error: "User not found" }, null, 2),
                mimeType: "text/plain"
            }],
        };
    }


    return {
          contents: [{uri: uri.href, text: JSON.stringify(user, null, 2), mimeType: "application/json"}],
    }

});

server.tool("create-user", "Create a new user in database", {
    name: z.string().describe("The name of the user"),
    email: z.string().email().describe("The email address of the user"),
    address: z.string().optional().describe("The address of the user"),
    phoneNumber: z.string().optional().describe("The phone number of the user")
},{ 
    title: "Create User",
    description: "Create a new user in the database with the provided details",
   readOnlyHint: false,
   destructiveHint: false,
   idempotentHint: false,
   openWorldHint: true,
}, async(params)=>{

    try {

   const id = await createUser(params)

   return {
        content: [
            {
                type: "text",
                text: `User created successfully with ID: ${id}`
            }
        ],
        metadata: {
            userId: id
        }
   }

    } catch (error) {
        console.error("Error creating user:", error);
        return {
            content: [
                {
                    type: "text",
                    text: "Failed to create user. Please try again later."}
            ]
        }
    }
})


server.prompt("user-prompt-generate-fake-user", "Create a fake user",  {
    name: z.string().describe("The name of the user"),

}, ({name})=>{
    return {
        messages: [
            {
                role: "user",
                content:{
                    type: "text",
                    text: `Generate a fake user with the name ${name}.`
                }
            }
        ]
    }
})


async function createUser(params: { name: string, email: string, address?: string, phoneNumber?: string }) {  
     const users = await import("./data/users.json",{with: { type: "json" }}).then(m => m.default);

    const id = users.length + 1; // Simple ID generation logic

    users.push({
        id: id.toString(),
        name: params.name,
        email: params.email,
        address: params.address || "",
        phoneNumber: params.phoneNumber || ""
    })


   await fs.writeFile("./src/data/users.json", JSON.stringify(users, null, 2));

    return id.toString;
}

async function main(){
        const transport = new StdioServerTransport();
        await server.connect(transport);
}

main()