import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import app from "./cloudApi.js";
const port=Number(process.env.PORT||3001);
app.listen(port,"127.0.0.1",()=>console.log(`MasCodeX Cloud API: http://127.0.0.1:${port}`));
