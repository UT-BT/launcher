export type JokeLine<T> = {
    when: (data: T) => boolean
    line: (data: T) => string
}

export type JokeTable<T> = readonly JokeLine<T>[]

export function pickJoke<T>(table: JokeTable<T>, data: T): string | null {
    const joke = table.find(candidate => candidate.when(data))
    return joke ? joke.line(data) : null
}
