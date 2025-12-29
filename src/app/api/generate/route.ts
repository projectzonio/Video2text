import { NextRequest, NextResponse } from 'next/server';
import { genAI } from '@/lib/gemini';
import { processLocalVideo, extractFrame, cleanupVideo } from '@/lib/video-processor';
import fs from 'fs';
import path from 'path';

export async function POST(req: NextRequest) {
    const encoder = new TextEncoder();

    // Create a streaming response
    const stream = new ReadableStream({
        async start(controller) {
            const sendUpdate = (type: string, payload: any) => {
                const message = JSON.stringify({ type, ...payload }) + '\n';
                controller.enqueue(encoder.encode(message));
            };

            let filePath: string | undefined;

            try {
                // Parse FormData instead of JSON
                const formData = await req.formData();
                const file = formData.get('file') as File | null;
                const modelName = formData.get('modelName') as string || "gemini-3-pro-preview";
                const secondaryPrompt = formData.get('secondaryPrompt') as string || "";

                if (!file) {
                    sendUpdate('error', { message: 'Video file is required' });
                    controller.close();
                    return;
                }

                // MVP Strategy with Real-time Progress
                let promptInstructions = `
**Role:**
You are the "Vid2Doc Visual Engine Technical Writer." Your task is to transform raw video analysis data (transcripts, visual descriptions, and detected objects) from the video into a user-friendly, step-by-step tutorial.

**Objective:**
Create an "easy-to-understand" guide that replicates the experience of watching the video but in a structured text format. The user must be able to complete the task without leaving your document.

**Strict Guidelines & Constraints:**

1.  **LINK PRESERVATION (Critical):**
    * You MUST include every specific URL detected in the source data.
    * Do not summarize links away. If the source mentions a hosting provider page (e.g., Hostinger URL), you must embed it directly in the relevant step using Markdown: \`[Link Text](URL)\`.
    * *Failure to include links is a critical error.*

2.  **VISUAL ANCHORING:**
    * Since this is a "Visual Engine," you must indicate where visual aids are needed.
    * After every major action step (e.g., "Click Manage Panel," "Select Plan"), insert a placeholder tag for the backend to inject a screenshot.
    * **Format:** \`![Reference Image: [timestamp/description]]\`

3.  **ACTION-ORIENTED FORMATTING:**
    * **Commands:** Any terminal command, game command, or code snippet MUST be wrapped in a code block (e.g., \`whitelist add [name]\`).
    * **UI Elements:** Bold the names of buttons, menus, and labels exactly as they appear on screen (e.g., Click **Create Instance**).

4.  **STRUCTURE:**
    * Start with a brief **Prerequisites** section (What do I need? Money? Software?).
    * Use numbered lists for the main steps.
    * End with a **Troubleshooting** section if errors are mentioned in the video.
`;

                if (secondaryPrompt) {
                    promptInstructions += `
\n\nIMPORTANT: The user has a specific question about this video: "${secondaryPrompt}"
Answer this question precisely and concisely based on the visual evidence in the video. Put the answer in the 'specific_answer' field.
`;
                }

                promptInstructions += `\nFormat output as JSON: { "title": "...", "summary": "...", "specific_answer": "...", "content_markdown": "...", "timestamps": [] }`;

                const systemPrompt = promptInstructions;

                // Video Processing Pipeline with Progress Tracking
                console.log("Starting video processing pipeline...");
                let fileUri: string | undefined;

                try {
                    // Use processLocalVideo instead of processVideo
                    const processed = await processLocalVideo(file, (step: 'downloading' | 'uploading' | 'processing', progress?: number) => {
                        sendUpdate('progress', { step, progress });
                    });
                    fileUri = processed.fileUri;
                    filePath = processed.filePath;
                } catch (processingError: any) {
                    console.error("Video processing failed:", processingError);
                    sendUpdate('error', { message: `Video processing failed: ${processingError.message}` });
                    controller.close();
                    return;
                }

                if (!fileUri) {
                    sendUpdate('error', { message: 'Failed to upload video' });
                    controller.close();
                    return;
                }

                sendUpdate('progress', { step: 'generating' });

                const model = genAI.getGenerativeModel({ model: modelName });

                const result = await model.generateContent({
                    contents: [
                        {
                            role: "user",
                            parts: [
                                { text: systemPrompt },
                                {
                                    fileData: {
                                        mimeType: "video/mp4",
                                        fileUri: fileUri
                                    }
                                }
                            ]
                        }
                    ]
                });

                const response = result.response;
                let text = response.text();

                // -------------------------------------------------------------------------
                // POST-PROCESSING: Visual Engine - Screenshot Extraction
                // -------------------------------------------------------------------------
                if (filePath) {
                    try {
                        const screenshotDir = path.join(process.cwd(), 'public', 'screenshots');
                        if (!fs.existsSync(screenshotDir)) {
                            fs.mkdirSync(screenshotDir, { recursive: true });
                        }

                        // Regex to find placeholders: ![Reference Image: [02:14]] or similar variations
                        // Matches: ![Reference Image: [02:14]] or ![Reference Image: 02:14]
                        const regex = /!\[Reference Image:.*?(\d{1,2}:\d{2}).*?\]/g;
                        const matches = Array.from(text.matchAll(regex));

                        console.log(`Found ${matches.length} potential screenshots to extract.`);

                        // Process serially to avoid spawning too many ffmpeg processes
                        for (const match of matches) {
                            const originalTag = match[0];
                            const timestamp = match[1]; // e.g., "02:14"

                            console.log(`Extracting screenshot for ${timestamp}...`);
                            const filename = await extractFrame(filePath, timestamp, screenshotDir);

                            if (filename) {
                                const publicUrl = `/screenshots/${filename}`;
                                // Replace match with actual image markdown
                                // e.g. ![Screenshot at 02:14](/screenshots/frame-123.jpg)
                                text = text.replace(originalTag, `![Screenshot at ${timestamp}](${publicUrl})`);
                            } else {
                                // Fallback: Just keep the timestamp reference text if extraction fails
                                text = text.replace(originalTag, `*(Visual reference at ${timestamp})*`);
                            }
                        }

                    } catch (err) {
                        console.error("Error during screenshot extraction:", err);
                    } finally {
                        // CRITICAL: Cleanup the large video file
                        if (filePath) {
                            cleanupVideo(filePath);
                        }
                    }
                }
                // -------------------------------------------------------------------------

                // Attempt to parse JSON from the response
                let jsonResponse;
                try {
                    const cleanedText = text.replace(/```json/g, '').replace(/```/g, '').trim();
                    jsonResponse = JSON.parse(cleanedText);

                    // If the model put the markdown inside the JSON, we need to update it with our modified text (thumbnails)
                    // Depending on how Gemini structured the output, it might be in `content_markdown`.
                    // We must ensure the `content_markdown` field reflects our `text` variable updates.
                    // But `text` is the RAW response. The JSON parsing happens ON the raw response.
                    // So `jsonResponse.content_markdown` currently contains the OLD placeholders.

                    // Optimization: We should parse FIRST, then replace in `content_markdown`.
                    // But wait, the previous code parsed `text`. 
                    // Let's re-assign the content_markdown with the modified text if it looks like the prompt followed instructions.

                    // Actually, simpler logic:
                    // 1. Parse original text to get JSON structure.
                    // 2. Perform replacements on `jsonResponse.content_markdown`.

                    // Let's refactor the order slightly in this block to be safe.

                } catch (e) {
                    // If JSON parsing failed, we likely have raw markdown in `text`.
                    // And we already performed replacements on `text` above.
                    // So we just use `text`.
                    jsonResponse = {
                        title: "Generated Guide",
                        summary: "Could not parse structured output.",
                        content_markdown: text,
                        timestamps: []
                    };
                }

                // If we successfully parsed JSON, we need to apply the screenshot replacements to the `content_markdown` field within that Object.
                // Re-running replacement on the specific field:
                if (jsonResponse && jsonResponse.content_markdown) {
                    // Since we modified `text` above, but `text` included the JSON braces etc,
                    // it's cleaner to just re-run the replacement logic on `jsonResponse.content_markdown`.
                    // However, that would mean double extraction or complex logic.

                    // BETTER APPROACH:
                    // The `text` variable above contains the modified JSON string (because we did text.replace on the WHOLE response).
                    // So specific_answer or content_markdown fields are ALREADY matched and replaced!
                    // We just need to parse the *modified* `text`.

                    try {
                        const cleanedText = text.replace(/```json/g, '').replace(/```/g, '').trim();
                        jsonResponse = JSON.parse(cleanedText);
                    } catch (e) {
                        // Fallback again
                        jsonResponse = {
                            title: "Generated Guide",
                            summary: "Could not parse structured output.",
                            content_markdown: text,
                            timestamps: []
                        };
                    }
                }

                sendUpdate('result', { data: jsonResponse });
                controller.close();

            } catch (error: any) {
                console.error('Error generating content:', error);
                // Ensure cleanup happens on error too
                if (filePath) cleanupVideo(filePath);

                sendUpdate('error', { message: error.message || 'Internal Server Error' });
                controller.close();
            }
        }
    });

    return new NextResponse(stream, {
        headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Transfer-Encoding': 'chunked',
        },
    });
}
