console.log("TEST FILE STARTED");

import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

console.log("API KEY EXISTS:", !!process.env.GEMINI_API_KEY);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

console.log("GEMINI CLIENT CREATED");

const response = await ai.models.generateContent({
  model: "gemini-3.6-flash",
  contents: "Say hello to ReWear"
});

console.log("GEMINI RESPONSE RECEIVED");
console.log(response.text);