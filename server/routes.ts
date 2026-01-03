import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import session from "express-session";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import MemoryStore from "memorystore";

const SessionStore = MemoryStore(session);

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Auth Setup
  app.use(
    session({
      secret: process.env.SESSION_SECRET || "secret",
      resave: false,
      saveUninitialized: false,
      store: new SessionStore({ checkPeriod: 86400000 }),
      cookie: { secure: process.env.NODE_ENV === "production" },
    })
  );

  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const user = await storage.getUserByUsername(username);
        if (!user) return done(null, false, { message: "Incorrect username." });
        
        const isValid = await comparePasswords(password, user.password);
        if (!isValid) return done(null, false, { message: "Incorrect password." });
        
        return done(null, user);
      } catch (err) {
        return done(err);
      }
    })
  );

  passport.serializeUser((user: any, done) => done(null, user.id));
  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (err) {
      done(err);
    }
  });

  // Auth Routes
  app.post(api.auth.login.path, passport.authenticate("local"), (req, res) => {
    res.json(req.user);
  });

  app.post(api.auth.logout.path, (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.json({ message: "Logged out" });
    });
  });

  app.post(api.auth.register.path, async (req, res) => {
    try {
      const input = api.auth.register.input.parse(req.body);
      const existing = await storage.getUserByUsername(input.username);
      if (existing) {
        return res.status(400).json({ message: "Username already exists" });
      }
      
      const hashedPassword = await hashPassword(input.password);
      const user = await storage.createUser({ ...input, password: hashedPassword });
      
      req.login(user, (err) => {
        if (err) throw err;
        res.status(201).json(user);
      });
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: err.errors[0].message });
      } else {
        res.status(500).json({ message: "Internal server error" });
      }
    }
  });

  app.get(api.auth.me.path, (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    res.json(req.user);
  });

  // Middleware to protect routes
  const requireAuth = (req: any, res: any, next: any) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    next();
  };

  // Ride Routes
  app.get(api.rides.list.path, requireAuth, async (req, res) => {
    const rides = await storage.getRidesByUser((req.user as any).id);
    res.json(rides);
  });

  app.post(api.rides.create.path, requireAuth, async (req, res) => {
    try {
      // Check active rides limit (3)
      const activeRides = (await storage.getRidesByUser((req.user as any).id))
        .filter(r => r.status !== 'completed');
      
      if (activeRides.length >= 3) {
        return res.status(400).json({ message: "Maximum 3 concurrent rides allowed" });
      }

      const input = api.rides.create.input.parse(req.body);
      const ride = await storage.createRide({
        ...input,
        userId: (req.user as any).id,
        currentLat: input.pickupLat,
        currentLng: input.pickupLng,
        status: "pending"
      });
      res.status(201).json(ride);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: err.errors[0].message });
      } else {
        res.status(500).json({ message: "Internal server error" });
      }
    }
  });

  app.get(api.rides.get.path, requireAuth, async (req, res) => {
    const ride = await storage.getRide(Number(req.params.id));
    if (!ride) return res.sendStatus(404);
    if (ride.userId !== (req.user as any).id) return res.sendStatus(403);
    const driver = ride.driverId ? await storage.getDriver(ride.driverId) : null;
    res.json({ ...ride, driver });
  });

  // Driver/Admin Routes
  app.get(api.drivers.list.path, async (req, res) => {
    // Public or protected? Let's make it public for map
    const drivers = await storage.getAllDrivers();
    res.json(drivers);
  });

  app.get(api.admin.stats.path, async (req, res) => {
    const stats = await storage.getStats();
    res.json(stats);
  });


  // --- SIMULATION LOGIC ---
  const SIM_INTERVAL = 1000;
  const SPEED_FACTORS: Record<string, number> = {
    auto: 0.0002,
    cab: 0.0003,
    ambulance: 0.0005,
    truck: 0.0001,
  };

  setInterval(async () => {
    try {
      const activeRides = await storage.getActiveRides();

      for (const ride of activeRides) {
        if (ride.status === 'pending') {
          // Assign Driver
          const driver = await storage.getAvailableDriver(ride.vehicleType);
          if (driver) {
            await storage.assignDriverToRide(ride.id, driver.id);
            await storage.updateDriverStatus(driver.id, "busy");
          }
        } else if (ride.status === 'driver_assigned') {
          // Transition to arriving immediately for sim
          await storage.updateRideStatus(ride.id, 'driver_arriving');
        } else if (ride.status === 'driver_arriving') {
           // Move driver towards pickup
           // For simplicity, we just teleport driver to pickup in a few ticks or make ride start
           // Let's assume driver is AT pickup for simplicity in this lite version, or move ride.
           // Actually, ride.currentLat/Lng tracks the VEHICLE.
           // If driver arriving, vehicle is moving from driver's initial pos to pickup.
           // We simplify: just switch to ride_started
           await storage.updateRideStatus(ride.id, 'ride_started');
        } else if (ride.status === 'ride_started' || ride.status === 'en_route') {
          // Move towards drop
          const speed = SPEED_FACTORS[ride.vehicleType] || 0.0002;
          const dx = ride.dropLat - (ride.currentLat || ride.pickupLat);
          const dy = ride.dropLng - (ride.currentLng || ride.pickupLng);
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < speed) {
            // Arrived
            await storage.updateRidePosition(ride.id, ride.dropLat, ride.dropLng);
            await storage.updateRideStatus(ride.id, 'completed');
            if (ride.driverId) {
               // Update driver pos
               await storage.updateDriverPosition(ride.driverId, ride.dropLat, ride.dropLng);
               await storage.updateDriverStatus(ride.driverId, 'available');
            }
          } else {
            // Move
            const ratio = speed / dist;
            const newLat = (ride.currentLat || ride.pickupLat) + dx * ratio;
            const newLng = (ride.currentLng || ride.pickupLng) + dy * ratio;
            await storage.updateRidePosition(ride.id, newLat, newLng);
            await storage.updateRideStatus(ride.id, 'en_route');
            if (ride.driverId) {
               await storage.updateDriverPosition(ride.driverId, newLat, newLng);
            }
          }
        }
      }
    } catch (err) {
      console.error("Simulation error:", err);
    }
  }, SIM_INTERVAL);

  // Seed Data
  if (process.env.NODE_ENV !== 'production') {
    const drivers = await storage.getAllDrivers();
    if (drivers.length === 0) {
      console.log("Seeding drivers...");
      const types = ['auto', 'cab', 'ambulance', 'truck'];
      // Bengaluru center roughly 12.9716, 77.5946
      for (let i = 0; i < 10; i++) {
        await storage.createDriver({
          name: `Driver ${i + 1}`,
          vehicleType: types[i % types.length],
          status: 'available',
          lat: 12.9716 + (Math.random() - 0.5) * 0.1,
          lng: 77.5946 + (Math.random() - 0.5) * 0.1,
        });
      }
      // Create admin user
      const hashed = await hashPassword("admin123");
      await storage.createUser({
        username: "admin@uberclone.com",
        password: hashed,
        role: "admin"
      });
      console.log("Seeding complete.");
    }
  }

  return httpServer;
}
