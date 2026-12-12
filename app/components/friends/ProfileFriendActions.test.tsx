import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { SyncMe } from '@/app/utils/syncMe'
import { ProfileFriendButtons, profileRelation } from './ProfileFriendActions'

const DATA: SyncMe = {
    mode: 2,
    max_list: 100,
    friends: [{ id: '11', name: 'Ann', trusts_you: false, playing: null, join: null }],
    added_you: [{ id: '12', name: 'Bob' }],
    blocked: [{ id: '13', name: 'Cat' }],
}

const render = (friend: boolean, blocked: boolean, error: string | null = null) => renderToStaticMarkup(
    <ProfileFriendButtons relation={{ friend, blocked }} busy={false} error={error} onFriend={() => undefined} onBlock={() => undefined} />,
)

describe('profile friend actions', () => {
    it('reads the relation from your lists', () => {
        expect(profileRelation(DATA, '11')).toEqual({ friend: true, blocked: false })
        expect(profileRelation(DATA, '12')).toEqual({ friend: false, blocked: false })
        expect(profileRelation(DATA, '13')).toEqual({ friend: false, blocked: true })
    })

    it('offers Add friend to someone not on your list', () => {
        const markup = render(false, false)
        expect(markup).toContain('Add friend')
        expect(markup).not.toContain('Remove friend')
        expect(markup).toContain('aria-label="More player actions"')
    })

    it('offers Remove friend to a friend', () => {
        expect(render(true, false)).toContain('Remove friend')
    })

    it('shows a write error in place', () => {
        expect(render(false, false, 'Your Friends list is full.')).toContain('Your Friends list is full.')
    })
})
