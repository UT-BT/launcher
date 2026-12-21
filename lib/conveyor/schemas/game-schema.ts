import { z } from 'zod'

export const SYNC_JOIN_VALUE = /^[1-9]\d{0,19}-\d{1,9}$/

export const SYNC_HOLD_VALUE = /^[0-9a-f]{16}$/

export const FOLLOW_VALUE = /^\d{1,25}$/

export const gameIpcSchema = {
    launchGame: {
        args: z.tuple([
            z.string().min(1), // ip
            z.number().int().positive(), // port
            z.string().regex(SYNC_JOIN_VALUE).nullable(),
            z.string().regex(SYNC_HOLD_VALUE).nullable(),
            z.string().regex(FOLLOW_VALUE).nullable(),
        ]),
        return: z.void(),
    },
    joinRunningGame: {
        args: z.tuple([
            z.string().min(1), // ip
            z.number().int().positive(), // port
            z.boolean(), // asSpectator
            z.string().regex(SYNC_JOIN_VALUE).nullable(),
            z.string().regex(SYNC_HOLD_VALUE).nullable(),
            z.string().regex(FOLLOW_VALUE).nullable(),
        ]),
        return: z.void(),
    },
    launchGameStandalone: {
        args: z.tuple([]),
        return: z.void(),
    },
    fetchServers: {
        args: z.tuple([]),
        return: z.array(z.any()),
    },
    fetchPatrons: {
        args: z.tuple([]),
        return: z.object({
            tier1: z.array(z.string()).optional(),
            tier2: z.array(z.string()).optional(),
            tier3: z.array(z.string()).optional(),
        }),
    },
    pingServer: {
        args: z.tuple([
            z.string().refine(ip => {
                const octets = ip.split('.');
                if (octets.length !== 4) return false;
                return octets.every(octet => {
                    const n = Number(octet);
                    return /^\d+$/.test(octet) && n >= 0 && n <= 255;
                });
            }, { message: "Invalid IPv4 address" })
        ]),
        return: z.number(),
    },
    validateCurrentInstallation: {
        args: z.tuple([]),
        return: z.object({
            valid: z.boolean(),
            version: z.string().optional(),
        }),
    },
    isGameRunning: {
        args: z.tuple([]),
        return: z.boolean(),
    },
}
