import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { FriendRelation } from '@/app/utils/friendRelations'
import { ProfileFriendButtons } from './ProfileFriendActions'

const render = (relation: FriendRelation, error: string | null = null) => renderToStaticMarkup(
    <ProfileFriendButtons relation={relation} busy={false} error={error} onFriend={() => undefined} onBlock={() => undefined} />,
)

const buttons = (markup: string) => [...markup.matchAll(/<button[^>]*>(.*?)<\/button>/g)]
    .map(match => match[0].match(/aria-label="([^"]+)"/)?.[1] ?? match[1].replace(/<[^>]+>/g, ''))

describe('profile friend actions', () => {
    it('offers Add friend to someone with no relation', () => {
        expect(buttons(render('none'))).toEqual(['Add friend', 'More player actions'])
    })

    it('offers Accept request to someone who sent you one', () => {
        expect(buttons(render('received'))).toEqual(['Accept request', 'More player actions'])
    })

    it('says Requested, with Cancel, after you sent one', () => {
        const markup = render('sent')
        expect(markup).toContain('Requested')
        expect(buttons(markup)).toEqual(['Cancel request', 'More player actions'])
    })

    it('says Friends, with Remove, for a friend', () => {
        const markup = render('friends')
        expect(markup).toContain('>Friends<')
        expect(buttons(markup)).toEqual(['Remove friend', 'More player actions'])
    })

    it('offers no friend button to a player you block', () => {
        const markup = render('blocked')
        expect(markup).toContain('Blocked')
        expect(buttons(markup)).toEqual(['More player actions'])
    })

    it('shows a write error in place', () => {
        expect(render('none', 'Your friends list or theirs is full.')).toContain('Your friends list or theirs is full.')
    })
})
