// Runs the model away from the page, so the page stays smooth while it answers.
import { WebWorkerMLCEngineHandler } from "./web-llm-0.2.89.js";
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (msg) => handler.onmessage(msg);
