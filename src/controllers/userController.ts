import type { Request, Response } from "express";
import { prisma } from "../db";
import bcrypt from "bcrypt";
import listEndpoints from 'express-list-endpoints';
import { logger } from '../utils/logger';
import jwt from "jsonwebtoken";
import router from "../routes/routes";




// Interface extension so TypeScript allows req.user and req.file

interface ExpressEndpoint {
  path: string;
  methods: string[];
  middlewares: string[];
}


export const routes = async(req: Request, res: Response) => {
  // Automatically scans Express internal routing table (works in production build)
  const rawEndpoints = listEndpoints(router) as ExpressEndpoint[];

  // Filter out the dashboard endpoint itself so it stays clean
  const filteredEndpoints = rawEndpoints.filter(ep => ep.path !== '/api/routes');

  // Generate a modern, highly readable HTML page on the fly
  const htmlDashboard = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>API Route Directory</title>
      <style>
        :root {
          --bg-main: #0f172a;
          --bg-card: #1e293b;
          --text-main: #f8fafc;
          --text-muted: #94a3b8;
          --get-color: #10b981;
          --post-color: #3b82f6;
          --put-color: #f59e0b;
          --delete-color: #ef4444;
        }
        body {
          font-family: system-ui, -apple-system, sans-serif;
          background-color: var(--bg-main);
          color: var(--text-main);
          margin: 0;
          padding: 2rem;
        }
        .container {
          max-width: 900px;
          margin: 0 auto;
        }
        header {
          margin-bottom: 2rem;
          border-bottom: 1px solid #334155;
          padding-bottom: 1rem;
        }
        h1 { margin: 0; font-size: 1.75rem; color: #f1f5f9; }
        p { color: var(--text-muted); margin: 0.5rem 0 0 0; font-size: 0.95rem; }
        .badge-count {
          background: #334155;
          padding: 0.2rem 0.6rem;
          border-radius: 12px;
          font-size: 0.85rem;
        }
        .route-card {
          background-color: var(--bg-card);
          border-radius: 8px;
          padding: 1rem;
          margin-bottom: 0.75rem;
          display: flex;
          align-items: center;
          gap: 1rem;
          border: 1px solid #334155;
          transition: transform 0.15s ease;
        }
        .route-card:hover {
          transform: translateX(4px);
          border-color: #475569;
        }
        .method-badge {
          font-family: monospace;
          font-weight: 700;
          font-size: 0.85rem;
          padding: 0.4rem 0.75rem;
          border-radius: 6px;
          min-width: 65px;
          text-align: center;
          text-transform: uppercase;
        }
        .GET { background: rgba(16, 185, 129, 0.15); color: var(--get-color); border: 1px solid rgba(16, 185, 129, 0.3); }
        .POST { background: rgba(59, 130, 246, 0.15); color: var(--post-color); border: 1px solid rgba(59, 130, 246, 0.3); }
        .PUT { background: rgba(245, 158, 11, 0.15); color: var(--put-color); border: 1px solid rgba(245, 158, 11, 0.3); }
        .DELETE { background: rgba(239, 68, 68, 0.15); color: var(--delete-color); border: 1px solid rgba(239, 68, 68, 0.3); }
        .path-text {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 1rem;
          color: #e2e8f0;
          flex-grow: 1;
        }
        .middleware-tag {
          font-size: 0.75rem;
          color: var(--text-muted);
          background: #334155;
          padding: 0.2rem 0.4rem;
          border-radius: 4px;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <header>
          <h1>Backend API Directory <span class="badge-count">${filteredEndpoints.length} total</span></h1>
          <p>Production environment active routes. Automatically mapped using application reflection.</p>
        </header>
        
        <main>
          ${filteredEndpoints.map(endpoint => 
            endpoint.methods.map(method => `
              <div class="route-card">
                <span class="method-badge ${method}">${method}</span>
                <span class="path-text">${endpoint.path}</span>
                ${endpoint.middlewares.length > 1 ? `<span class="middleware-tag">Has Middleware</span>` : ''}
              </div>
            `).join('')
          ).join('')}
        </main>
      </div>
    </body>
    </html>
  `;

  // Send down the visually complete web document
  res.setHeader('Content-Type', 'text/html');
  res.status(200).send(htmlDashboard);
}

export const signUp = async(req: Request, res: Response) => {
    const{name, email, password} = req.body // stores input from body
    try{
        // Basic required-field validation
        if(!name || !email || !password) {
            return res.status(400).json({ message: "All fields required" });
        }

        // Minimal email format check
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(String(email).toLowerCase())) {
          return res.status(400).json({ message: "Invalid email address" });
        }

        // Minimal password length requirement
        if (String(password).length < 6) {
          return res.status(400).json({ message: "Password must be at least 6 characters" });
        }

     // 1. Check if the user already exists
     const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }, // Normalizing email to lowercase is highly recommended
    });

    if (existingUser) {
      return res.status(409).json({ message: "User already exists" });
    }

    // 2. Hash your password here before inserting (e.g., using bcrypt)

        const hashedPassword = await bcrypt.hash(password, 10); //call bcrypt to hash password and save hashed password

        const user = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        password: hashedPassword,
      },
      // Safely return only the fields the frontend needs
      select: {
        id: true,
        name: true,
        email: true,
      },
    });
    
     
    // 1. Create a clean, simple object for the payload
const payload = { 
  id: Number(user.id),     // Ensure it's a primitive number/string
  email: String(user.email) // Ensure it's a primitive string
};

// 2. Pass the clean payload and cast the options
    // Ensure JWT secret is configured
    if (!process.env.JWT_SECRET) {
      logger.error('JWT_SECRET is not configured in environment');
      return res.status(500).json({ success: false, message: 'Server misconfiguration: auth secret missing' });
    }

    const token = jwt.sign(
      payload,
      process.env.JWT_SECRET as string,
      {
        expiresIn: (process.env.JWT_EXPIRES_IN || "1d") as any,
      }
    );
    //  5. Send the proper Express response
    return res.status(201).json({
      success: true,
      message: "User created successfully",
      token,
      user: user,
    });

    }

   catch (error) {
    // Log the full error for diagnostics
    logger.error({ err: error }, "Sign-up process failed unexpectedly");

    // Handle common Prisma unique constraint race (defensive)
    // Prisma client errors expose `code === 'P2002'` for unique constraint violations
    const maybeCode = (error as any)?.code;
    if (maybeCode === 'P2002') {
      return res.status(409).json({ success: false, message: 'User already exists' });
    }

    // Fallback generic error
    return res.status(500).json({
      success: false,
      message: "Unexpected error: sign up failed."
    });
  } /* end of error catcher */
}// end of signUp



export const signIn = async (req: Request, res: Response) =>{
  const {email, password}= req.body;
  try{
    if (!email||!password){
      return res.status(400).json({
        success: false,
        message: "email and password required"
      });
    }
    //find by email
    // Use findFirst so we can filter by non-unique fields like `deletedAt`
    const user = await prisma.user.findFirst({
      where: { email: email.toLowerCase(), deletedAt: null },
    });

    if(!user){
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }
    const PasswordValid = await bcrypt.compare(password, user.password);
    if(!PasswordValid){
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }


    
   // 1. Create a clean, simple object for the payload
const payload = { 
  id: Number(user.id),     // Ensure it's a primitive number/string
  email: String(user.email) // Ensure it's a primitive string
};

// 2. Pass the clean payload and cast the options
const token = jwt.sign(
  payload, 
  process.env.JWT_SECRET as string, 
  { 
    expiresIn: (process.env.JWT_EXPIRES_IN || "1d") as any // 'any' bypasses strict type checking for the option
  }
);


    return res.status(200).json({
      success: true,
      message: "Sign-in completed",
      token,
      user:{
        id: user.id,
        email: user.email,
      },
    });
  } catch (error){
    logger.error({err: error}, "#panic sign in process failed");

  
    return res.status(500).json({
      success: false,
      message: "unexpected server error"
    });

  }
};



