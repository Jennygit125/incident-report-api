import { z } from 'zod';
import { cloudinary } from '../cloudinaryConfig.js';
import type { Request, Response } from 'express';
import type { UploadApiResponse } from 'cloudinary';
import { prisma } from "../db.js"; // Added .js extension
import { logger } from "../utils/logger.js"; // Added .js extension
import { Severity } from '../generated/index.js'; 

// Zod Schema for strict validation
const IncidentSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  authorId: z.string().transform(Number),
  latitude: z.string().transform(Number).optional(),
  longitude: z.string().transform(Number).optional(),
  address: z.string().optional(),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
});

export const createIncident = async (req: Request, res: Response): Promise<void> => {
  try {
    const validatedData = IncidentSchema.parse(req.body);
    let imageUrl: string | null = null;

    if (req.file) {
      // Strictly type the upload result
      const fileBuffer = req.file.buffer;

      const uploadResult = await new Promise<UploadApiResponse>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: 'citizens_reports' },
          (error, result) => {
            if (error) reject(error);
            // Ensure result exists before resolving
            else if (result) resolve(result);
            else reject(new Error('Unknown Cloudinary upload error'));
          }
        );
        stream.end(fileBuffer);
      });
      
      imageUrl = uploadResult.secure_url;
    }

   const newIncident = await prisma.incident.create({
      data: {
        title: validatedData.title,
        description: validatedData.description,
        authorId: validatedData.authorId,
        
        // 1. Map Zod's 'undefined' to Prisma's 'null' for nullable fields
        latitude: validatedData.latitude ?? null,
        longitude: validatedData.longitude ?? null,
        address: validatedData.address ?? null,
        
        // 2. imageUrl is already initialized as string | null, so pass it directly
        imageUrl: imageUrl, 
        
        // 3. Severity is special: it has a @default() in Prisma, so it DOES NOT accept null. 

        ...(validatedData.severity && { severity: validatedData.severity as Severity }),
      },
    });

    res.status(201).json(newIncident);

  } catch (error) {
    if (error instanceof z.ZodError) {
      // Explicitly cast to z.ZodError to satisfy the strict compiler
      const zodError = error as z.ZodError;
      
      res.status(400).json({ 
        error: 'Validation failed',
        details: zodError.issues
      });
      return;
    }

    const err = error as { http_code?: number; message?: string; name?: string };
    if (err.http_code === 403) {
      logger.error({ err }, 'Cloudinary auth failed while creating incident');
      res.status(502).json({ error: 'Cloudinary authentication failed', details: err.message });
      return;
    }
    
    logger.error({ err: error }, 'Error creating incident');
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

export const getIncident = async (req: Request, res: Response): Promise<void> => {
  try {
    // Note: To make req.user work in strict TS, you must extend the Express Request interface globally
    if (!req.user?.id) {
      res.status(401).json({ success: false, message: "Unauthorized access." });
      return;
    }

    const authorId = Number(req.user.id);

    const userRecords = await prisma.incident.findMany({
      where: { authorId: authorId },
      orderBy: { createdAt: "desc" }
    });

    res.status(200).json({ success: true, count: userRecords.length, data: userRecords });
  } catch (error) {
    logger.error({ err: error }, `Failed to fetch data records for user ID: ${req.user?.id}`);
    res.status(500).json({ success: false, message: "An unexpected error occurred while retrieving your data." });
  }
};


export const getAllIncidents = async (req: Request, res: Response) => {

  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: "Forbidden: Admins only" });
  }

  try {
    const incidents = await prisma.incident.findMany({
      orderBy: { createdAt: 'desc' }, // Newest first
    });

    res.status(200).json(incidents);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch incidents" });
  }
};