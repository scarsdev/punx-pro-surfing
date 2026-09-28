// Types for the local community server (plain ESM JavaScript) so TypeScript tests can import it.
import type {Server} from 'node:http';
export function createCommunityServer(options?:{dataFile?:string;now?:()=>number}):Promise<{server:Server;flush:()=>Promise<unknown>}>;
