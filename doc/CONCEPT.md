# Vid2Doc Visual Engine - Concept

## Vision
**Vid2Doc** is a "Visual-First" AI engine designed to transform technical video content (specifically YouTube tutorials) into structured, high-quality written documentation.

Unlike traditional transcription tools that rely on audio-to-text (STT), Vid2Doc treats video as a **visual source**. It "watches" the video to understand code snippets, UI interactions, and workflows that are often shown but not spoken.

## Core Philosophy
1.  **Visual Understanding**: We use Multimodal AI (Gemini 1.5/2.0/3.0) to analyze video frames directly. If a speaker types code, we capture the code. If they click a button, we describe the action.
2.  **No Hallucinations**: By downloading and processing the actual video file (instead of just passing the URL to a text model), we ensure the AI is grounded in reality.
3.  **Structure**: The output is not a transcript; it is a **Guide**. It has titles, summaries, code blocks, and steps.

## Use Cases
*   Converting coding tutorials into specialized blog posts.
*   Creating documentation from internal team demos.
*   Extracting "shown but not said" configurations from technical reviews.

## Technology Stack
*   **Frontend**: Next.js 14+ (App Router), Tailwind CSS.
*   **Backend**: Next.js API Routes (Serverless functions).
*   **Video Processing**: `yt-dlp` (Python) for robust extraction.
*   **AI Engine**: Google Gemini API (Multimodal File API).
