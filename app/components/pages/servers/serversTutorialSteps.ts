import type React from 'react'
import type { TutorialStep } from '@/app/components/shared/Tutorial'

export type { TutorialStep }

export interface StepRefs {
    searchRef: React.RefObject<HTMLElement | null>
    regionRef: React.RefObject<HTMLElement | null>
    togglesRef: React.RefObject<HTMLElement | null>
    presetsButtonRef: React.RefObject<HTMLButtonElement | null>
    firstSectionRef: React.RefObject<HTMLElement | null>
    firstRowPlayerRef: React.RefObject<HTMLElement | null>
    firstRowActionsRef: React.RefObject<HTMLElement | null>
    firstGroupActionsRef: React.RefObject<HTMLElement | null>
    joinEmptyRef: React.RefObject<HTMLElement | null>
}

export interface StepActions {
    setPresetsMenuOpen: (open: boolean) => void
}

export interface StepOptions {
    canJoin: boolean
}

export const GROUP_RULE = 'Joining a synced group links you with everyone in it. If someone in the group lets you join, Play together takes you straight in. If not, Ask to play lets you pick a player to ask.'

export const GROUP_WATCH_RULE = "Watch lets you pick one of the group's servers. From there you can follow every player in the group."

export const GROUP_STEP: TutorialStep = {
    id: 'group',
    title: 'One Play and one Watch per synced group',
    body: `${GROUP_RULE}\n\n${GROUP_WATCH_RULE}`,
}

export const JOIN_EMPTY_STEP: TutorialStep = {
    id: 'join-empty',
    title: 'Join empty server',
    body: 'Want to play on your own? Join empty server picks a free server in the region you choose and starts your game on it. The count beside it says how many servers are free.\n\nChoose a specific server in the window to pick one yourself.',
}

export function buildSteps(refs: StepRefs, actions: StepActions, { canJoin }: StepOptions): TutorialStep[] {
    return [
        {
            id: 'welcome',
            title: 'Welcome!',
            body: 'Quick tour of the server list.\n\nUse Next / Prev to move, or Skip to dismiss.',
        },
        {
            id: 'search',
            title: 'Search',
            body: 'One search box for maps, servers and players.',
            targetRef: refs.searchRef,
        },
        {
            id: 'region',
            title: 'Region',
            body: 'Pick a region to see only its servers, or All for every region.',
            targetRef: refs.regionRef,
        },
        {
            id: 'toggles',
            title: 'Friends playing and Synced',
            body: 'Friends playing keeps the servers your friends are on (signed in). Synced keeps the servers linked into a synced group.',
            targetRef: refs.togglesRef,
        },
        {
            id: 'presets',
            title: 'Saved filters',
            body: 'Save a combination you use often and load it with one click.',
            targetRef: refs.presetsButtonRef as React.RefObject<HTMLElement | null>,
            onEnter: () => actions.setPresetsMenuOpen(true),
            onExit: () => actions.setPresetsMenuOpen(false),
        },
        ...(canJoin ? [{ ...JOIN_EMPTY_STEP, targetRef: refs.joinEmptyRef }] : []),
        {
            id: 'sections',
            title: 'Playing now',
            body: 'The servers with players, with their count. Synced groups come first, each under one header, then the other servers by ping. Filters and search apply to it.',
            targetRef: refs.firstSectionRef,
        },
        {
            id: 'player',
            title: 'Who is playing',
            body: 'Each server shows its region\'s flag (point at it or tap it for the full name) and its player, with the friend icon after a friend\'s name, or Free on a group server nobody is on.\n\nPoint at or tap the eye under Watching to see who is spectating.',
            targetRef: refs.firstRowPlayerRef,
        },
        {
            id: 'actions',
            title: canJoin ? 'Play, Watch and favorites' : 'Favorites',
            body: canJoin
                ? 'Play joins a server with a free slot. Watch spectates an occupied one. When a server offers more than one, the arrow beside the button lists them all. The launcher sets up your game and starts it.\n\nStar a server to keep it on your Home page.'
                : 'Star a server to keep it on your Home page.',
            targetRef: refs.firstRowActionsRef,
        },
        ...(canJoin ? [{ ...GROUP_STEP, targetRef: refs.firstGroupActionsRef }] : []),
        {
            id: 'done',
            title: 'All set',
            body: 'That\'s it! Reopen the tutorial any time using the (?) icon in the top right.',
            onEnter: () => actions.setPresetsMenuOpen(false),
        },
    ]
}
