import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Daily eligibility re-evaluation for all creators
crons.interval("evaluate all creator eligibility", { hours: 24 }, internal.eligibilityJobs.evaluateAllCreators, {});

// Cleanup stale stream viewers every 30 seconds
crons.interval("cleanup stale stream viewers", { seconds: 30 }, internal.streams.cleanupStaleViewers, {});

export default crons;
