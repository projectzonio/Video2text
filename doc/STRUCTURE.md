# Project Structure (Rozcestník)

## Root Directory
*   `src/` - Application source code.
*   `doc/` - Project documentation.
*   `public/` - Static assets.
*   `package.json` - Node.js dependencies.
*   `tsconfig.json` - TypeScript configuration.

## Source Map (`src/`)

### `src/app/` (Next.js App Router)
*   **`page.tsx`**: The main frontend entry point. Contains the UI for URL input, model selection, and result display.
*   **`layout.tsx`**: Global layout wrapper (fonts, metadata).
*   **`globals.css`**: Tailwind directives and global styles (Dark Mode).
*   **`api/generate/route.ts`**: The Backend API endpoint. Orchestrates the flow: Receive URL -> Process Video -> Call AI -> Return JSON.

### `src/lib/` (Utilities)
*   **`gemini.ts`**: Configuration for Google Generative AI SDK (`GoogleGenerativeAI`, `GoogleAIFileManager`).
*   **`video-processor.ts`**: The core video extraction logic. Wraps `yt-dlp` to download YouTube videos to a temp directory for AI processing.

## Key Configuration Files
*   `.env.local`: Stores the `GOOGLE_API_KEY`.
*   `next.config.mjs`: Next.js configuration.
*   `tailwind.config.ts`: Tailwind theme settings.
