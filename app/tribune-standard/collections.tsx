/** A season's grid of thumbnails, and the page for each look in it. */
import { proxyUrl } from '../lib/images'
import seasons from './data/seasons.json'
import { Page } from './layout'

export type Season = (typeof seasons)[number]
export type Look = Season['looks'][number]

/** Six thumbnails to a row, as the 950px grid holds. */
const PER_ROW = 6

const altOf = (season: Season, look: Look) => `${season.name} ${look.name}`

export function CollectionPage({ season }: { season: Season }) {
  const rows: Look[][] = []

  for (let start = 0; start < season.looks.length; start += PER_ROW) {
    rows.push(season.looks.slice(start, start + PER_ROW))
  }

  return (
    <Page
      file={`collections/${season.slug}.html`}
      title={`Tribune Standard - ${season.name}`}
      keywords={season.keywords}
      credits={season.credits}
    >
      {rows.map((row) => (
        <div className="span-24 collection last" key={row[0]!.slug}>
          {row.map((look, index) => (
            <div className={index === PER_ROW - 1 ? 'span-4 last' : 'span-4'} key={look.slug}>
              <a href={`../${season.slug}/${look.slug}.html`} title={altOf(season, look)}>
                <img src={proxyUrl(look.thumb)} alt={altOf(season, look)} width="150" height="225" />
              </a>
            </div>
          ))}
        </div>
      ))}
      {season.lookbook && (
        <div className="span-24 collection last">
          <div className="lookbook">
            <h3>
              <a href={`../${season.lookbook.href}`} target="_blank" rel="noreferrer">
                {season.lookbook.label}
              </a>
            </h3>
          </div>
        </div>
      )}
    </Page>
  )
}

/** A neighbour's thumbnail with an arrow laid over it. */
function Neighbour({ season, look, direction }: { season: Season; look: Look; direction: 'next' | 'prev' }) {
  return (
    <>
      <img src={proxyUrl(look.thumb)} alt={altOf(season, look)} width="150" height="225" />
      <div className="arrow">
        <a href={`${look.slug}.html`} title={altOf(season, look)}>
          <img src={`../assets/images/${direction}.png`} alt={direction} width="150" height="225" />
        </a>
      </div>
    </>
  )
}

export function LookPage({ season, index }: { season: Season; index: number }) {
  const look = season.looks[index]!
  // Both arrows wrap: the last look leads back to the first.
  const next = season.looks[(index + 1) % season.looks.length]!
  const previous = season.looks.at(index - 1)!

  return (
    <Page
      file={`${season.slug}/${look.slug}.html`}
      title={`Tribune Standard ${season.name} - ${look.name}`}
      keywords="tribune standard, Tawfik Mounayer"
      credits={season.lookCredits}
      // Fetched ahead, so an arrow dissolves into a picture and not a blank.
      head={[next, previous].map((neighbour) => (
        <link rel="preload" as="image" href={proxyUrl(neighbour.image)} fetchPriority="low" key={neighbour.slug} />
      ))}
    >
      <div className="span-24 collection last">
        <div className="span-20">
          <img src={proxyUrl(look.image)} alt={altOf(season, look)} width="790" height="1185" />
        </div>
        <div className="span-4 last">
          <div className="description">
            <h4>{look.name}</h4>
            <p className="description">
              {look.description.map((line, position) => (
                <span key={line}>
                  {position > 0 && <br />}
                  {line}
                </span>
              ))}
            </p>
          </div>
          <Neighbour season={season} look={next} direction="next" />
          <Neighbour season={season} look={previous} direction="prev" />
        </div>
      </div>
    </Page>
  )
}
