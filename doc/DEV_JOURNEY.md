# Development Journey (Průběh & Debugging)

This document chronicles the technical challenges faced during the implementation of the "Visual-First" pipeline, focusing on the critical shift from naive URL processing to robust video downloading.

## 1. The "Hallucination" Phase
**Problem**: Initially, we sent the YouTube URL directly to the Gemini API as text.
*   **Observation**: The user noticed the AI was "hallucinating" content (describing a React tutorial instead of a TeamSpeak server setup) because it couldn't actually "see" the video content behind the URL.
*   **Cause**: Gemini's `file_uri` or text input does not automatically scrape YouTube URLs. It relies on provided files.

## 2. The Naive Downloader (`ytdl-core`)
**Attempt 1**: Installed `@distube/ytdl-core` (a pure NodeJS library) to download the video.
*   **Failure**: The download failed immediately with `403 Forbidden` or `Sign code` errors.
*   **Why**: YouTube aggressively updates its player code to break simple scrapers. Node.js libraries often lag behind these changes.

## 3. The Pivot to `yt-dlp`
**Attempt 2**: Switched to `yt-dlp`, the Python-based "gold standard" for video extraction.
*   **Challenge**: The environment needed Python. We verified Python 3.13 was available.
*   **Implementation**: Wrote a wrapper to spawn `yt-dlp` as a subprocess.

## 4. The `ENOENT` / PATH Integration Hell
**Problem**: `spawn('yt-dlp', ...)` failed with `ENOENT`.
*   **Analysis**: Even though `pip install yt-dlp` succeeded, the executable was not in the system global PATH for the Node process.
*   **Solution**: Switched to invoking it via Python module: `spawn('python', ['-m', 'yt_dlp', ...])`. This bypassed PATH issues by using the known Python interpreter.

## 5. The Merging / `ffmpeg` Crisis
**Problem**: The tool would run, but fail with `ENOENT` when trying to upload.
*   **Deep Dive**: `yt-dlp` default behavior is to download the BEST video stream (often video-only) and BEST audio stream (audio-only) and then **merge** them.
*   **Blocker**: Merging requires `ffmpeg`. The system did not have `ffmpeg` installed.
*   **Result**: `yt-dlp` left two separate files (`.webm`) in the temp folder, but our code was looking for one merged `.mp4`.
*   **failed fix**: Attempted to install `ffmpeg-static` via npm, but encountered PowerShell execution policy blocks.

## 6. The Final "Single File" Solution
**Solution**: Instead of fighting the environment to install `ffmpeg`, we simplified the requirement.
*   **Strategy**: Instructed `yt-dlp` to download the **best single file** available (`-f best`).
    *   *Trade-off*: Max resolution is usually 720p instead of 4K.
    *   *Benefit*: No `ffmpeg` needed. No merging needed. 100% reliable.
*   **Refinement**: `yt-dlp` automatically appends extensions (e.g., download `.mp4` but get `.webm`). We updated the code to **dynamically find** the downloaded file by its timestamp prefix, regardless of whether it's mp4, webm, or mkv.

**Current Status**: The pipeline is robust. It downloads a 720p single file, detects the extension, uploads to Gemini, and produces accurate visual analysis.

## 7. The UX Feedback Loop (Streaming & Visualization)
**Problem**: The "Loading..." spinner was insufficient for a process taking 30-45 seconds (download -> upload -> process -> generate). Users needed to know the system hadn't stalled.
*   **Solution**: Implemented a streaming architecture.
    *   **Backend**: Converted `/api/generate` to return a `ReadableStream`. `processVideo` was updated to accept a callback for progress events.
    *   **Parsing Details**: Enhanced the download step to parse `yt-dlp` stdout for real-time percentage updates (e.g., `[download] 45.6%`) and stream this to the client.
    *   **Frontend**: Replaced the spinner with a multi-step workflow visualization:
        1.  **Downloading**: Shows real-time % progress.
        2.  **Uploading**: Indicates file transfer to Gemini.
        3.  **Processing**: Indicates AI visual analysis.
        4.  **Generating**: Indicates text generation.
*   **Result**: Users now trust the long-running process because they see continuous activity and granular progress.

## 8. Targeted Querying (The "Secondary Prompt")
**Problem**: Users often needed one specific fact from a 30-minute video (e.g., "What is the SSD write speed?") and didn't want to read the entire summary to find it.
*   **Solution**: Added a "Secondary Prompt" field to the UI.
    *   **Frontend**: A simple input below the URL.
    *   **Prompt Engineering**: If this field is populated, we inject a specific instruction to the System Prompt: "Answer this question specifically and concisely based on visual evidence."
    *   **Output**: The API returns a distinct `specific_answer` field, which the UI highlights in a dedicated card above the general summary.
*   **Impact**: Transforms the tool from a "Summarizer" into a "Visual Search Engine".
