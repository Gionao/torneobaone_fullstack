import { Router } from "express";
import { requireSuperAdmin } from "../../auth/middleware/require-super-admin";
import * as c from "./edizioni.controller";

export const router = Router();

router.use(requireSuperAdmin);
router.get("/", c.list);
router.post("/", c.create);
router.get("/:id", c.detail);
router.put("/:id", c.update);
router.post("/:id/squadre/:squadraId", c.linkSquadra);
router.delete("/:id/squadre/:squadraId", c.unlinkSquadra);
router.post("/:id/giocatori/:giocatoreId", c.linkGiocatore);
router.delete("/:id/giocatori/:giocatoreId", c.unlinkGiocatore);
