import { input, select } from "@inquirer/prompts";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { Tool } from "@modelcontextprotocol/sdk/types.js";
import { stderr } from "node:process";
import { record } from "zod/v4";

const mcp = new Client({name: "My MCP Client", version: "1.0.0", baseUrl: "http://localhost:3000"}, {
    capabilities: {
        sampling: {}
    }
})


const transport = new StdioClientTransport({
    command: "node",
    args: ["dist/server.js"],
    stderr: "ignore",

})

async function main() {

    await mcp.connect(transport);

  const [{tools, prompts, resources, resourceTemplates}] =  await Promise.all([
        mcp.listTools(),
        mcp.listPrompts(),
        mcp.listResources(),
        mcp.listResourceTemplates()

])

console.log("you are connected:", tools);
   while(true) {
        const option = await select({
            message: "what would you like to do?",
            choices: [
               "List tools",
                "List prompts",
                "List resources",
                "List resource templates",
            ]   
        })

        switch(option) {
            case "List tools":
                const toolName =  await select({
                    message: "Select a tool to execute",
                    choices: tools.map(tool => {
                        return {
                            name: tool.name,
                            value: tool.name,
                            description: tool.description || "No description available"
                        }
                    })
                });

                const tool = tools.find(t => t.name === toolName);
                if(!tool){
                    console.error("Tool not found");
                }else {
                     await   handleTool(tool)
                }
               
                console.log(`Executing tool: ${toolName}`);
                break;
            case "List prompts":
                console.log("Available prompts:", prompts);
                break;
            case "List resources":
                // const recourceUri =  await select({
                //     message: "Select a Recourse",
                //     choices: [
                //         ...r
                //     ]
                // });

                // const tool = tools.find(t => t.name === toolName);
                // if(!tool){
                //     console.error("Tool not found");
                // }else {
                //      await   handleTool(tool)
                // }
               
                // console.log(`Executing tool: ${toolName}`);
                break;
            case "List resource templates":
                console.log("Available resource templates:", resourceTemplates);
                break;
            default:
                console.error("Unknown option selected");
        }
   }
    
}

async function handleTool(tool: Tool) {
    const args: Record<string, string> = {}

    for(const [key, value] of Object.entries(tool.inputSchema.properties ??[])) {
        args[key] = await input({
            message: `Enter value for ${key} (${(value as {type: string}).type}):`,
        })
    }

   const res = await  mcp.callTool({ name: tool.name, arguments: args });


    console.log("Tool response:", res.content);

}


main()