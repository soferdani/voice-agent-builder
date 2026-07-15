import fs from "fs";
import path from "path";
import { AppState } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "state.json");

const seed: AppState = {
  assistantId: null,
  spec: null,
  leads: [
    {
      id: "lead-1",
      name: "Dani Sofer (your own phone)",
      phone: "+972543074547",
      company: "Sofer Imports Ltd",
      status: "new",
    },
    {
      id: "lead-2",
      name: "Noa Levi",
      phone: "+972500000001",
      company: "Acme Logistics",
      status: "new",
    },
    {
      id: "lead-3",
      name: "Avi Mizrahi",
      phone: "+972500000002",
      company: "Mizrahi Trading",
      status: "new",
    },
  ],
  calls: [],
};

export function readState(): AppState {
  if (!fs.existsSync(FILE)) writeState(seed);
  return JSON.parse(fs.readFileSync(FILE, "utf8")) as AppState;
}

export function writeState(state: AppState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(state, null, 2));
}

export function updateState(mutate: (s: AppState) => void): AppState {
  const state = readState();
  mutate(state);
  writeState(state);
  return state;
}
