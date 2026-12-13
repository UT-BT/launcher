import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')

const REMOVED_MODULES = [
    'app/utils/friendJoin.ts',
    'app/hooks/useFriendJoin.ts',
    'app/components/pages/FriendsPage.tsx',
    'app/components/friends/FriendsLists.tsx',
    'app/components/friends/WhoCanJoinYou.tsx',
]

const REMOVED_NAMES = /\b(friendJoin|useFriendJoin|FriendsPage|FriendsLists|WhoCanJoinYou|FriendJoinButton|FriendJoinControl|GroupFriendJoin|pickFriendServer)\b/

function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
        if (entry.name === 'node_modules') return []
        const path = join(dir, entry.name)
        if (entry.isDirectory()) return sourceFiles(path)
        return /\.tsx?$/.test(entry.name) && path !== __filename ? [path] : []
    })
}

describe("the Friends page and the friend Join it replaced", () => {
    it.each(REMOVED_MODULES)('%s is gone', module => {
        expect(existsSync(join(root, module))).toBe(false)
    })

    it('nothing in the app, main process or tests imports or names them', () => {
        const offenders = ['app', 'lib', 'e2e']
            .flatMap(dir => sourceFiles(join(root, dir)))
            .flatMap(file => readFileSync(file, 'utf8').split('\n').flatMap((line, index) =>
                REMOVED_NAMES.test(line) ? [`${relative(root, file).replaceAll('\\', '/')}:${index + 1}`] : []))
        expect(offenders).toEqual([])
    })
})
