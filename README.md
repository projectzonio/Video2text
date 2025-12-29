# Vid2Doc Visual Engine

Vid2Doc is a "Visual-First" AI engine designed to transform technical video content into structured, high-quality written documentation. Unlike traditional transcription tools, it analyzes the visual content of the video using Multimodal AI (Google Gemini).

**Status:** Open Source, Free for All. Fork it, mod it, share it.

## Features

-   **Visual Analysis**: Uses Gemini 1.5 Pro / 3.0 Pro to "watch" the video.
-   **Local Processing**: Upload video files directly (no YouTube scraping).
-   **Structured Output**: Generates a guide with titles, summaries, code blocks, and steps.
-   **Screenshot Extraction**: Automatically extracts relevant frames from the video to act as visual aids in the documentation.

## Getting Started

1.  **Clone the repository**
2.  **Install dependencies**:
    ```bash
    npm install
    ```
3.  **Set up Environment**:
    Create a `.env.local` file with your Gemini API key:
    ```
    GOOGLE_API_KEY=your_api_key_here
    ```
4.  **Run the development server**:
    ```bash
    npm run dev
    ```
5.  **Open [http://localhost:3000](http://localhost:3000)**

## License

MIT License. Free for everyone.

