import { NextResponse } from "next/server";
import { verifyFirebaseUser } from "../../../lib/server/crypto";

export const runtime = "nodejs";

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_TYPES = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
];

export async function POST(request: Request) {
    try {
        // 1. Authenticate caller using Firebase ID token
        try {
            await verifyFirebaseUser(request);
        } catch {
            return NextResponse.json(
                {
                    error: "UNAUTHORIZED",
                    message: "Authentication required to upload images.",
                },
                { status: 401 }
            );
        }

        // 2. Validate server-only Cloudinary credentials
        const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
        const apiKey = process.env.CLOUDINARY_API_KEY;
        const apiSecret = process.env.CLOUDINARY_API_SECRET;

        if (!cloudName || !apiKey || !apiSecret) {
            return NextResponse.json(
                {
                    error: "SERVER_CONFIG_ERROR",
                    message: "Server upload credentials are not configured.",
                },
                { status: 500 }
            );
        }

        const contentType = request.headers.get("content-type") || "";
        if (!contentType.includes("multipart/form-data")) {
            return NextResponse.json(
                {
                    error: "INVALID_CONTENT_TYPE",
                    message: "Request must be multipart/form-data.",
                },
                { status: 400 }
            );
        }

        const formData = await request.formData().catch(() => null);
        if (!formData) {
            return NextResponse.json(
                {
                    error: "INVALID_FORM_DATA",
                    message: "Failed to parse form data.",
                },
                { status: 400 }
            );
        }

        const file = formData.get("file");
        if (!file || !(file instanceof Blob)) {
            return NextResponse.json(
                {
                    error: "MISSING_FILE",
                    message: "No image file provided in form data.",
                },
                { status: 400 }
            );
        }

        // Validate MIME type
        const mimeType = file.type.toLowerCase();
        if (!ALLOWED_IMAGE_TYPES.includes(mimeType)) {
            return NextResponse.json(
                {
                    error: "INVALID_FILE_TYPE",
                    message: "Only JPG, PNG, and WebP images are allowed.",
                },
                { status: 400 }
            );
        }

        // Validate file size
        if (file.size > MAX_IMAGE_SIZE_BYTES) {
            return NextResponse.json(
                {
                    error: "FILE_TOO_LARGE",
                    message: "Image size exceeds the 5MB limit.",
                },
                { status: 400 }
            );
        }

        // Validate image magic bytes (JPEG, PNG, WebP) so spoofed Content-Type headers are rejected
        const headerBytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
        const isJpeg =
            headerBytes.length >= 3 &&
            headerBytes[0] === 0xff &&
            headerBytes[1] === 0xd8 &&
            headerBytes[2] === 0xff;
        const isPng =
            headerBytes.length >= 8 &&
            headerBytes[0] === 0x89 &&
            headerBytes[1] === 0x50 &&
            headerBytes[2] === 0x4e &&
            headerBytes[3] === 0x47 &&
            headerBytes[4] === 0x0d &&
            headerBytes[5] === 0x0a &&
            headerBytes[6] === 0x1a &&
            headerBytes[7] === 0x0a;
        const isWebp =
            headerBytes.length >= 12 &&
            headerBytes[0] === 0x52 &&
            headerBytes[1] === 0x49 &&
            headerBytes[2] === 0x46 &&
            headerBytes[3] === 0x46 &&
            headerBytes[8] === 0x57 &&
            headerBytes[9] === 0x45 &&
            headerBytes[10] === 0x42 &&
            headerBytes[11] === 0x50;

        if (!isJpeg && !isPng && !isWebp) {
            return NextResponse.json(
                {
                    error: "INVALID_IMAGE_SIGNATURE",
                    message: "File contents do not match a valid JPG, PNG, or WebP image.",
                },
                { status: 400 }
            );
        }

        // Construct Cloudinary Basic Authentication header
        const basicAuth = Buffer.from(`${apiKey}:${apiSecret}`).toString("base64");
        const authHeader = `Basic ${basicAuth}`;

        // Cloudinary Upload API endpoint (strictly api.cloudinary.com)
        const targetUrl = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;

        // For authenticated upload with Basic Auth, only the file is required in FormData
        const cloudinaryForm = new FormData();
        cloudinaryForm.append("file", file);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => {
            controller.abort();
        }, 20000);

        let response: Response;
        let responseText: string;
        let xCldError: string | null = null;

        try {
            response = await fetch(targetUrl, {
                method: "POST",
                headers: {
                    Authorization: authHeader,
                },
                body: cloudinaryForm,
                signal: controller.signal,
            });

            clearTimeout(timeoutId);
            responseText = await response.text();
            xCldError = response.headers.get("x-cld-error");

            if (process.env.NODE_ENV !== "production" || !response.ok) {
                console.error(
                    `[Cloudinary Upload Diagnostic] Target: ${targetUrl} | Status: ${response.status} | X-Cld-Error: ${xCldError || "none"}`
                );
            }
        } catch (fetchErr: unknown) {
            clearTimeout(timeoutId);
            console.error("Cloudinary network upload error:", fetchErr);

            return NextResponse.json(
                {
                    error: "UPSTREAM_NETWORK_ERROR",
                    message: "Failed to connect to image upload service.",
                },
                { status: 502 }
            );
        }

        if (response.ok) {
            try {
                const parsed = JSON.parse(responseText);
                if (parsed && typeof parsed.secure_url === "string") {
                    return NextResponse.json({
                        success: true,
                        secure_url: parsed.secure_url,
                    });
                }
            } catch {
                // Response not valid JSON
            }
        }

        if (xCldError || responseText) {
            console.error(
                "Cloudinary upload failed:",
                response.status,
                xCldError || responseText.slice(0, 300)
            );
        }

        return NextResponse.json(
            {
                error: "CLOUDINARY_UPLOAD_FAILED",
                message: "Image upload failed. Please try a different image.",
                status: response.status,
            },
            { status: response.status >= 500 ? 502 : 400 }
        );
    } catch (err: unknown) {
        console.error("Profile upload internal error:", err);
        return NextResponse.json(
            {
                error: "INTERNAL_ERROR",
                message: "Internal server error.",
            },
            { status: 500 }
        );
    }
}
