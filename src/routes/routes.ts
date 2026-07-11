import { Router } from "express";
import { 
  signUp, signIn, routes
} from "../controllers/userController";
import { upload } from "../cloudinaryConfig";
import { createIncident, getAllIncidents, getIncident } from "../controllers/incidentController";
import { authorizeRoles, isAuthenticated } from "../utils/Authentication";


const router: Router = Router();

// --- Public Routes ---
router.get("/routes", routes);
router.post("/signUp", signUp);
router.post("/signIn", signIn);

//
router.post("/incident",isAuthenticated, upload.single('image'), createIncident);
router.get("/incident",isAuthenticated, getIncident);

router.get("/incident/all", isAuthenticated, authorizeRoles('admin'), getAllIncidents);


export default router;