/**
 * Sets a new password for an existing account, straight in the database.
 * For when the admin (or anyone) has forgotten their password.
 *
 *   npm run reset-password -- you@example.com
 *
 * You'll be asked for the new password twice; it isn't shown while you type
 * and isn't saved in your terminal history.
 */
import { config } from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import readline from "node:readline";

config({ path: ".env.local" });
config({ path: ".env" });

import UserModule from "../models/User";

// tsx can hand a CommonJS-compiled model over wrapped as { default: Model }.
const User = ((UserModule as unknown as { default?: typeof UserModule }).default ??
  UserModule) as typeof UserModule;

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
    let prompted = false;
    out._writeToOutput = (s: string) => {
      if (!prompted) {
        out.output.write(s);
        prompted = true;
      } else if (s.includes("\n")) {
        out.output.write("\n");
      }
    };
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function run() {
  const email = (process.argv[2] ?? "").toLowerCase().trim();
  if (!email || !email.includes("@")) {
    console.error("Usage: npm run reset-password -- you@example.com");
    process.exit(1);
  }
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI is not set in .env.local or .env.");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const user = await User.findOne({ email });
  if (!user) {
    console.error(`No account found for ${email}.`);
    await mongoose.disconnect();
    process.exit(1);
  }

  const password = await askHidden("New password (at least 8 characters): ");
  if (password.length < 8) {
    console.error("Password must be at least 8 characters.");
    await mongoose.disconnect();
    process.exit(1);
  }
  const again = await askHidden("Type it again: ");
  if (again !== password) {
    console.error("The two passwords don't match. Nothing was changed.");
    await mongoose.disconnect();
    process.exit(1);
  }

  user.passwordHash = await bcrypt.hash(password, 10);
  user.disabled = false;
  await user.save();

  console.log(`Password updated for ${email} (role: ${user.role}). You can sign in now.`);
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
