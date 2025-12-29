import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileManager } from '@/lib/gemini';
import { FileState } from '@google/generative-ai/server';
import ffmpegPath from 'ffmpeg-static';

export type ProgressCallback = (step: 'downloading' | 'uploading' | 'processing', progress?: number) => void;

// Helper to cleanup file
export function cleanupVideo(filePath: string) {
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        console.log(`Cleaned up temp file: ${filePath}`);
    }
}

// Extract a frame at a specific timestamp (format: "MM:SS" or "HH:MM:SS" or seconds)
export async function extractFrame(videoPath: string, timestamp: string, outputDir: string): Promise<string | null> {
    let binaryPath = ffmpegPath;

    // Fallback if ffmpeg-static returns a weird path or null (common in Next.js/Webpack envs)
    if (!binaryPath || !fs.existsSync(binaryPath)) {
        // Try to find it in the project root node_modules
        const localPath = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
        if (fs.existsSync(localPath)) {
            binaryPath = localPath;
        } else {
            // Try one level up just in case
            const upperPath = path.join(process.cwd(), '..', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
            if (fs.existsSync(upperPath)) {
                binaryPath = upperPath;
            }
        }
    }

    if (!binaryPath) {
        console.error("ffmpeg binary not found. ffmpeg-static might not be correctly installed or resolved.");
        return null;
    }

    console.log(`Using ffmpeg binary at: ${binaryPath}`);

    const filename = `frame-${Date.now()}-${Math.random().toString(36).substring(7)}.jpg`;
    const outputPath = path.join(outputDir, filename);

    // Convert timestamp like "02:14" to seconds for more robust seeking if needed, 
    // but ffmpeg accepts HH:MM:SS or SS.ms directly.

    return new Promise((resolve) => {
        const args = [
            '-ss', timestamp,
            '-i', videoPath,
            '-frames:v', '1',
            '-q:v', '2', // High quality jpg
            outputPath
        ];

        console.log(`Extracting frame at ${timestamp} to ${outputPath}...`);
        const child = spawn(binaryPath, args);

        child.on('close', (code) => {
            if (code === 0 && fs.existsSync(outputPath)) {
                resolve(filename);
            } else {
                console.error(`ffmpeg failed to extract frame at ${timestamp}, code: ${code}`);
                resolve(null);
            }
        });

        child.on('error', (err) => {
            console.error('ffmpeg spawn error:', err);
            resolve(null);
        });
    });
}

// Revised function to process local video file
export async function processLocalVideo(file: File, onProgress?: ProgressCallback): Promise<{ fileUri: string, filePath: string }> {
    const fileBase = `vid2doc-${Date.now()}`;
    const tempDir = os.tmpdir();
    const tempFilePath = path.join(tempDir, `${fileBase}-${file.name}`);

    console.log(`Processing local video: ${file.name}`);
    if (onProgress) onProgress('downloading', 0); // Reusing 'downloading' state as 'uploading to server'

    // Write file to temp
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    fs.writeFileSync(tempFilePath, buffer);
    console.log(`Saved temp file: ${tempFilePath}`);

    if (onProgress) onProgress('downloading', 100);

    console.log('Uploading to Gemini...');
    if (onProgress) onProgress('uploading');

    // 2. Upload to Gemini
    const uploadResponse = await fileManager.uploadFile(tempFilePath, {
        mimeType: "video/mp4",
        displayName: "Vid2Doc Video",
    });

    const fileUri = uploadResponse.file.uri;
    const fileName = uploadResponse.file.name;
    console.log(`Uploaded video: ${fileUri}`);

    // 3. Wait for Processing
    let remoteFile = await fileManager.getFile(fileName);
    while (remoteFile.state === FileState.PROCESSING) {
        console.log(`Processing video... Current state: ${remoteFile.state}`);
        if (onProgress) onProgress('processing');
        await new Promise((resolve) => setTimeout(resolve, 5000));
        remoteFile = await fileManager.getFile(fileName);
    }

    if (remoteFile.state === FileState.FAILED) {
        throw new Error("Video processing failed by Gemini.");
    }

    console.log('Video processing ready.');

    return { fileUri, filePath: tempFilePath };
}
