import { displayMapName } from '@/app/utils/format'
import type { JokeTable } from '../jokes'
import { formatCount } from '../storyFormat'
import { type Cup, matchesCovered, plural } from './cupFormat'

export const CUP_JOKES: JokeTable<Cup> = [
    {
        when: cup => cup.role === 'player' && !!cup.group_maps && cup.group_maps[1] > 0 && cup.group_maps[0] === cup.group_maps[1],
        line: cup => `Group stage: ${formatCount(cup.group_maps![1])} maps played, ${formatCount(cup.group_maps![0])} won. Not a single map dropped, beasts.`,
    },
    {
        when: cup => cup.role === 'player' && cup.medal === 'gold' && !!cup.record && cup.record.matches.w >= 2,
        line: cup => `${formatCount(cup.record!.matches.w)} matches won. The trophy shelf has a new tenant.`,
    },
    {
        when: cup => cup.role === 'player' && cup.medal === 'silver' && !!cup.one_map_from_gold && !!cup.record && cup.record.maps.w >= 2,
        line: cup => `${formatCount(cup.record!.maps.w)} maps won across the cup. Next year: the last one.`,
    },
    {
        when: cup => cup.role === 'player' && !!cup.signature && cup.signature.picked >= 2 && cup.signature.won === cup.signature.picked,
        line: cup => `You picked ${displayMapName(cup.signature!.map)} ${formatCount(cup.signature!.picked)} times and won it every time. Comfort food.`,
    },
    {
        when: cup => cup.role === 'crew' && matchesCovered(cup) >= 2,
        line: cup => `${formatCount(matchesCovered(cup))} matches covered. You carried the event.`,
    },
    {
        when: cup => cup.role === 'crew' && matchesCovered(cup) === 0 && !!cup.predictions && cup.predictions.bets > 0,
        line: cup => `${plural(cup.predictions!.bets, 'bet', 'bets')} placed without playing a single map. A strategic mastermind.`,
    },
    {
        when: cup => !!cup.predictions?.best_call && cup.predictions.best_call.payout > 0,
        line: cup => `Your best call paid ${formatCount(cup.predictions!.best_call!.payout)} coins. The crystal ball worked.`,
    },
]
