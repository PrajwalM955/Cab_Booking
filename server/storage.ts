import { db } from "./db";
import { users, drivers, rides, type User, type InsertUser, type Driver, type InsertDriver, type Ride, type InsertRide } from "@shared/schema";
import { eq, and, ne } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Drivers
  getDriver(id: number): Promise<Driver | undefined>;
  getAllDrivers(): Promise<Driver[]>;
  getAvailableDriver(vehicleType: string): Promise<Driver | undefined>;
  createDriver(driver: InsertDriver): Promise<Driver>;
  updateDriverStatus(id: number, status: string): Promise<Driver>;
  updateDriverPosition(id: number, lat: number, lng: number): Promise<Driver>;

  // Rides
  getRide(id: number): Promise<Ride | undefined>;
  getRidesByUser(userId: number): Promise<(Ride & { driver: Driver | null })[]>;
  getAllRides(): Promise<Ride[]>; // For admin
  getActiveRides(): Promise<Ride[]>; // For simulation
  createRide(ride: InsertRide): Promise<Ride>;
  updateRideStatus(id: number, status: string): Promise<Ride>;
  updateRidePosition(id: number, lat: number, lng: number): Promise<Ride>;
  assignDriverToRide(rideId: number, driverId: number): Promise<Ride>;
  
  // Stats
  getStats(): Promise<{ totalRides: number; activeRides: number; availableDrivers: number }>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getDriver(id: number): Promise<Driver | undefined> {
    const [driver] = await db.select().from(drivers).where(eq(drivers.id, id));
    return driver;
  }

  async getAllDrivers(): Promise<Driver[]> {
    return await db.select().from(drivers);
  }

  async getAvailableDriver(vehicleType: string): Promise<Driver | undefined> {
    // Simple assignment: pick first available driver of type
    const [driver] = await db.select()
      .from(drivers)
      .where(and(
        eq(drivers.vehicleType, vehicleType),
        eq(drivers.status, "available")
      ))
      .limit(1);
    return driver;
  }

  async createDriver(driver: InsertDriver): Promise<Driver> {
    const [newDriver] = await db.insert(drivers).values(driver).returning();
    return newDriver;
  }

  async updateDriverStatus(id: number, status: string): Promise<Driver> {
    const [driver] = await db.update(drivers)
      .set({ status })
      .where(eq(drivers.id, id))
      .returning();
    return driver;
  }

  async updateDriverPosition(id: number, lat: number, lng: number): Promise<Driver> {
    const [driver] = await db.update(drivers)
      .set({ lat, lng })
      .where(eq(drivers.id, id))
      .returning();
    return driver;
  }

  async getRide(id: number): Promise<Ride | undefined> {
    const [ride] = await db.select().from(rides).where(eq(rides.id, id));
    return ride;
  }

  async getRidesByUser(userId: number): Promise<(Ride & { driver: Driver | null })[]> {
    const userRides = await db.select({
      ride: rides,
      driver: drivers,
    })
    .from(rides)
    .leftJoin(drivers, eq(rides.driverId, drivers.id))
    .where(eq(rides.userId, userId))
    .orderBy(rides.createdAt); // Most recent last, or desc? instructions say "List active rides"

    return userRides.map(({ ride, driver }) => ({ ...ride, driver }));
  }

  async getAllRides(): Promise<Ride[]> {
    return await db.select().from(rides);
  }

  async getActiveRides(): Promise<Ride[]> {
    return await db.select().from(rides).where(ne(rides.status, "completed"));
  }

  async createRide(insertRide: InsertRide): Promise<Ride> {
    const [ride] = await db.insert(rides).values(insertRide).returning();
    return ride;
  }

  async updateRideStatus(id: number, status: string): Promise<Ride> {
    const [ride] = await db.update(rides)
      .set({ status })
      .where(eq(rides.id, id))
      .returning();
    return ride;
  }

  async updateRidePosition(id: number, lat: number, lng: number): Promise<Ride> {
    const [ride] = await db.update(rides)
      .set({ currentLat: lat, currentLng: lng })
      .where(eq(rides.id, id))
      .returning();
    return ride;
  }

  async assignDriverToRide(rideId: number, driverId: number): Promise<Ride> {
    const [ride] = await db.update(rides)
      .set({ driverId, status: "driver_assigned" })
      .where(eq(rides.id, rideId))
      .returning();
    return ride;
  }

  async getStats(): Promise<{ totalRides: number; activeRides: number; availableDrivers: number }> {
    const allRides = await db.select().from(rides);
    const active = allRides.filter(r => r.status !== 'completed').length;
    const allDrivers = await db.select().from(drivers);
    const available = allDrivers.filter(d => d.status === 'available').length;
    
    return {
      totalRides: allRides.length,
      activeRides: active,
      availableDrivers: available,
    };
  }
}

export const storage = new DatabaseStorage();
