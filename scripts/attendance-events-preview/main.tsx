import { createRoot } from "react-dom/client";
import "@/app/globals.css";
import { EventWorkflowPreview } from "@/features/attendance-preview/events/workflow-preview";

const root = document.getElementById("root");
if (!root) throw new Error("Preview root is missing.");
createRoot(root).render(<EventWorkflowPreview />);
