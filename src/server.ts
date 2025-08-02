import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "node:fs/promises";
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