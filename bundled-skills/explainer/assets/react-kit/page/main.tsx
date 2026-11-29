// The fixed shell of one page: the build script copies this file and index.html next to App.tsx on
// every build. The language, accent and <title> come from <Page> in App.tsx. (index.html carries no
// comment on purpose: an HTML comment ahead of the bundle can make tools that embed the built
// file inside a <script> misparse it.)
import { createRoot } from "react-dom/client";
import "@kit/theme.css";
import { initFrame } from "@kit/frame";
import App from "./App";

initFrame();
createRoot(document.getElementById("root")!).render(<App />);
