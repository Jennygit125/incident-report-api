import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import userRoutes from "./routes/routes";

const app = express();
const PORT = process.env.PORT || 3000;

// Trust first proxy when deployed behind a load balancer (for secure cookies, rate limiter correctness)
if (process.env.TRUST_PROXY === '1' || process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

app.use(helmet());

// Restrict CORS to the frontend origin(s)
const allowedOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
app.use(cors({
  origin: allowedOrigin,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Limit JSON body size to mitigate large payload attacks
app.use(express.json({ limit: '10kb' }));

// Use morgan only in non-production for human-friendly logs
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' }
});

app.use('/', apiLimiter, userRoutes);

app.listen(PORT, () => {
  console.log(` ESM Server online on port ${PORT}`);
});