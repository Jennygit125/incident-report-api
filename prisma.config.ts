import 'dotenv/config' // Must be line 1
import { defineConfig, env } from 'prisma/config'

export default defineConfig({
  datasource: {
    url: env('DATABASE_URL'), 
  },
})
