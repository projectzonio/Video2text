# Components & Functions

## Architecture Overview

```mermaid
graph LR
    User[User UI] -->|1. Paste URL + Select Model| API[Next.js API (/api/generate)]
    API -->|2. Invoke yt-dlp| YTDLP[Video Processor Library]
    YTDLP -- Stream Progress --> API
    API -- Stream Progress --> User
    YTDLP -->|3. Download Video| YouTube[YouTube]
    YTDLP -->|4. Save Temp File| TempFS[Local Temp Storage]
    API -->|5. Upload File| GeminiFiles[Gemini File API]
    API -->|6. Generate Content| GeminiModel[Gemini Pro/Flash Model]
    GeminiModel -->|7. Return JSON| API
    API -->|8. Stream Result| User
```

## Backend Modules

### 1. `src/lib/video-processor.ts`
**Function**: `processVideo(videoUrl: string, onProgress?: ProgressCallback): Promise<string>`
*   **Purpose**: Handles the "physical" extraction of video validation media with real-time feedback.
*   **Logic**:
    *   Generates a unique temp filename based on timestamp.
    *   Spawns a Python child process to run `yt-dlp`.
    *   **New**: Parses `yt-dlp` stdout to extract download percentage (e.g., `[download] 45.6%`) and invokes `onProgress('downloading', percent)`.
    *   Uses arguments `-f best` to fetch the single best compatible file (avoiding `ffmpeg` merge requirements).
    *   Dynamically discovers the downloaded file (handling `.mp4` vs `.webm` automatically).
    *   Uploads the file to Google's GenAI File Manager invoking `onProgress('uploading')`.
    *   Polls for processing completion (State: `ACTIVE`) invoking `onProgress('processing')`.
    *   Cleans up local temp files.
    *   **Returns**: The `fileUri` referencing the uploaded video in Google's cloud.

### 2. `src/app/api/generate/route.ts`
**Function**: `POST`
*   **Input**: `{ url: string, modelName: string, secondaryPrompt?: string }`
*   **Response Type**: `ReadableStream` (Chunked Transfer Encoding)
*   **Process**:
    *   Validates YouTube URL regex.
    *   Initializes a `ReadableStream`.
    *   Calls `processVideo` with a callback that enqueues `{"type": "progress", "step": "..."}` messages to the stream.
    *   Initializes the specific Gemini model requested.
    *   **New**: Injects `secondaryPrompt` instructions into the system prompt if provided.
    *   Sends a System Prompt instructing the model to act as a generic technical writer.
    *   Passes the `fileUri` in the user prompt.
    *   Enqueues the final result as `{"type": "result", "data": { ..., specific_answer: "..." }}`.
*   **Output Stream**: Sequence of JSON objects (Progress Updates -> Final Result or Error).

## Frontend Modules

### `src/app/page.tsx`
**Component**: `Home`
*   **State Management**:
    *   `model`: Selected Gemini model.
    *   `secondaryPrompt`: User's optional specific question.
    *   `currentStep`: Tracks the active workflow stage (`idle` -> `downloading` -> `uploading` -> `processing` -> `generating` -> `complete`).
    *   `downloadProgress`: Stores the real-time numeric percentage of the download.
*   **Workflow Visualization**:
    *   **WorkflowStep Component**: Displays the current status of each pipeline stage with visual indicators (spinners for active, checkmarks for completed, progress percentage for downloading).
*   **Stream Consumer**:
    *   Uses `fetch` and `getReader()` to consume the backend stream.
    *   Parses newline-delimited JSON chunks to update state in real-time.
*   **Renderer**: Uses `react-markdown` to render the returned Markdown into a styled, easy-to-read document.
