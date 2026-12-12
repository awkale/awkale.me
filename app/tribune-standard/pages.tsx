/** The six pages that are not part of a season: home, story, stores, collaborations, press, contact. */
import { proxyUrl } from '../lib/images'
import images from './data/pages.json'
import pressRows from './data/press.json'
import { Page, mailLink } from './layout'

const KEYWORDS = 'tribune standard, Tawfik Mounayer'

const lightbox = (
  <>
    <link rel="stylesheet" href="assets/css/lightbox.css" />
    <script src="assets/js/lightbox.js" defer />
  </>
)

/** A column divider: the original drew it with a one-pixel image. */
function Rule({ height }: { height: number }) {
  return (
    <div className="span-2 vertrule">
      <img src="assets/images/rule.gif" alt="" width="1" height={height} />
    </div>
  )
}

export function HomePage() {
  return (
    <Page
      file="index.html"
      title="Tribune Standard"
      keywords={`${KEYWORDS}, fashion, design, women clothing, Spring Summer 2013, Spring, Summer`}
      credits={9}
      head={
        <>
          <meta property="og:url" content="http://tribunestandard.com" />
          <meta property="og:title" content="Tribune Standard" />
          <meta
            property="og:description"
            content="Tribune Standard strikes a balance between utilitarian design and crafted flourishes."
          />
          <meta property="og:image" content="http://tribunestandard.com/assets/images/home/fw13/left.jpg" />
        </>
      }
    >
      <div className="span-24 home last">
        {/* The three slides crossfade, in tribunestandard.css. */}
        <div className="cf_wrapper">
          {images.home.slides.map((image, index) => (
            <div className="cf_element" id={`cf${index + 1}`} key={image}>
              <a href="collections/ss2014.html" title="Spring/Summer 2014">
                <img src={proxyUrl(image)} alt="Spring/Summer 2014" width="950" height="633" />
              </a>
            </div>
          ))}
        </div>
      </div>
      {images.home.looks.map((image, index) => (
        <div className={index === 2 ? 'span-8 home last' : 'span-8 home'} key={image}>
          <a href="collections/ss2014.html" title="Spring/Summer 2014">
            <img src={proxyUrl(image)} alt="Spring/Summer 2014" width="310" height="465" />
          </a>
        </div>
      ))}
    </Page>
  )
}

export function OurStoryPage() {
  const [first, second] = images.ourStory.portraits

  return (
    <Page file="ourstory.html" title="Tribune Standard - Our Story" keywords={KEYWORDS} credits={6}>
      <div className="span-24 last">
        <div className="span-11">
          <h2>TRIBUNE STANDARD</h2>
          <h3>
            [tribyoōn] A raised platform from which a speaker may address an audience / champion of the people.
            <br />
            [standərd] A level of quality or attainment.
          </h3>
          <img className="imgright" src={proxyUrl(images.ourStory.labels)} alt="labels" width="150" height="415" />
          <p>
            With a nod to seventies sportswear, Tribune Standard strikes a balance between utilitarian design and
            crafted flourishes. We feel passionate about the art of making clothing—details like tailoring, fit and
            finish that get overlooked too easily in the age of fast fashion and celebrity labels. It&#39;s these
            age-old traditions that make an item unique and have lasting style, so we&#39;re partnering with both large
            and small manufacturers that match our enthusiasm for the subtler things. In our quest to make beautiful
            clothes in the most responsible way, we take pride in our partnerships, from the Bolivian knitting
            cooperative that is making our hand knit sweaters for fall 2011 or our team of local pattern makers and
            artisans. With all the choices out there, we&#39;re striving for integrity, a focus on craft and a refined
            sensibility. Tribune Standard is aiming to bring something more to the table, the balance, the precision and
            thoughtfulness of design. It&#39;s about creating your own style and making choices that fit the life you
            want to live.
          </p>
        </div>

        <Rule height={530} />

        <div className="span-11 last">
          <h2>TAWFIK MOUNAYER</h2>
          <h3>
            Over the past decade and a half, Tawfik Mounayer has earned his elegantly embroidered stripes working for
            some of America&#39;s most recognizable sportswear brands.
          </h3>
          <img className="imgright" src={proxyUrl(first!)} alt="Tawfik Mounayer" width="190" />
          <img className="imgright" src={proxyUrl(second!)} alt="Tawfik Mounayer" width="190" />
          <p>
            Most recently serving as a vice president of design at Liz Claiborne, he has also had stints at Gap, Ann
            Taylor as well as the successful Isaac Mizrahi for Target collection. The charismatic designer likens his
            American sportswear and Seventies glamour penchant to a love child between Claire McCardell and Yves Saint
            Laurent - with Halston playing the role as godfather. Born in Israel but raised in upstate New York since
            the age of six, it was the bright lights of Manhattan that left a lasting imprint and ultimately led him to
            Seventh Avenue, first as a student at Parsons School of Design and later as a designer. Briefed on all
            things pop culture, peppered with a thorough understanding of fashion history, Mounayer draws on his innate
            designer sensibility and calculated experience to make clothes held to a new standard. A Tribune Standard.
          </p>
        </div>
      </div>
    </Page>
  )
}

export function StoresPage() {
  return (
    <Page file="stores.html" title="Tribune Standard - Stores" keywords={`${KEYWORDS}, contact`} credits={5}>
      <div className="span-24 stores">
        <h3 className="center">We are currently updating, please check back soon</h3>
      </div>
    </Page>
  )
}

export function ContactPage() {
  return (
    <Page file="contact.html" title="Tribune Standard - Contact" keywords={`${KEYWORDS}, contact`} credits={6}>
      <div className="span-16 contact">
        <img src={proxyUrl(images.contact)} alt="Contact" width="630" height="420" />
      </div>
      <div className="span-7 prepend-1 contact last">
        <p>
          <strong>TRIBUNE STANDARD</strong>
          <br />
          <span dangerouslySetInnerHTML={mailLink('info', 'info {at} tribunestandard.com', 'TRIBUNE STANDARD')} />
        </p>
        <p>
          <strong>PRESS</strong>
          <br />
          <span dangerouslySetInnerHTML={mailLink('press', 'press {at} tribunestandard.com', 'PRESS')} />
          <br />
        </p>
        <p>
          <strong>SALES</strong> <br />
          <span dangerouslySetInnerHTML={mailLink('sales', 'sales {at} tribunestandard.com', 'SALES')} />
          <br />
        </p>
      </div>
    </Page>
  )
}

/** One lightbox gallery behind a single picture: the other frames are hidden links. */
function Gallery({ name, images: gallery }: { name: string; images: string[] }) {
  return gallery.slice(1).map((image) => (
    // Never shown, so it needs no content: the lightbox reads only its address.
    // oxlint-disable-next-line jsx-a11y/anchor-has-content
    <a href={proxyUrl(image)} data-lightbox={name} hidden key={image} />
  ))
}

const VIDEOS = [
  { season: 'RESORT 2012', by: 'Video—Marcel Wepper', id: '27076706' },
  { season: 'Fall/Winter 2011', by: 'Video—Gravure', id: '19934593' },
]

function VimeoLink({ id }: { id: string }) {
  // A link and not a frame: the site's CSP allows none.
  return (
    <p>
      <a href={`https://vimeo.com/${id}`} target="_blank" rel="noopener">
        Watch on Vimeo
      </a>
    </p>
  )
}

export function CollaborationsPage() {
  const { illustrations, blahnik } = images.collaborations

  return (
    <Page
      file="collaborations.html"
      title="Tribune Standard - Collaborations"
      keywords={`${KEYWORDS}, collaborations`}
      credits={10}
      head={lightbox}
    >
      <div className="span-24 last">
        <div className="span-11">
          <h2>SPRING/SUMMER 2012</h2>
          <h3>Illustrations—Somsack Sikhounmuong for Tribune Standard</h3>
          <a href={proxyUrl(illustrations.gallery[0]!)} data-lightbox="illustrations">
            <img src={proxyUrl(illustrations.cover)} alt="Somsack Sikhounmuong" />
          </a>
          <Gallery name="illustrations" images={illustrations.gallery} />
          <br />
          <br />
        </div>

        <Rule height={355} />

        <div className="span-11 last">
          <h2>SPRING/SUMMER 2012</h2>
          <h3>Manolo Blahnik for Tribune Standard</h3>
          <a href={proxyUrl(blahnik.gallery[0]!)} data-lightbox="blahnik">
            <img src={proxyUrl(blahnik.cover)} alt="Manolo Blahnik" width="430" height="287" />
          </a>
          <Gallery name="blahnik" images={blahnik.gallery} />
          <br />
          <br />
        </div>
        <hr className="collabdivider" />
      </div>
      <div className="span-24 last">
        <h2>SPRING/SUMMER 2012</h2>
        <h3>
          Video—Pier 59 Digital Studios
          <br />
          Original Song by North of Madison
        </h3>
        <VimeoLink id="36114408" />
        <br />
        {VIDEOS.map((video) => (
          <div key={video.id}>
            <hr className="collabdivider" />
            <h2>{video.season}</h2>
            <h3>{video.by}</h3>
            <VimeoLink id={video.id} />
            <br />
          </div>
        ))}
        <br />
      </div>
    </Page>
  )
}

type PressItem = (typeof pressRows)[number][number] & {
  full?: string
  url?: string
  linkedCaption?: boolean
  natural?: boolean
}

/** A clipping opens in the lightbox, or else leads out to where it ran. */
function Clipping({ item }: { item: PressItem }) {
  const size = item.natural ? {} : { width: 230, height: 350 }
  const image = <img src={proxyUrl(item.image)} alt={item.alt} {...size} />
  const caption = (
    <h6>
      {item.caption.map((line, position) => (
        <span key={line}>
          {position > 0 && <br />}
          {line}{' '}
        </span>
      ))}
    </h6>
  )
  const out = { href: item.url, title: item.title, target: '_blank', rel: 'noreferrer' }

  return (
    <>
      {item.url ? (
        <a {...out}>{image}</a>
      ) : (
        <a data-lightbox="press" href={proxyUrl(item.full ?? item.image)} title={item.title}>
          {image}
        </a>
      )}
      {item.linkedCaption ? <a {...out}>{caption}</a> : caption}
    </>
  )
}

export function PressPage() {
  return (
    <Page
      file="press.html"
      title="Tribune Standard - Press"
      keywords={`${KEYWORDS}, press`}
      credits={6}
      head={lightbox}
    >
      {(pressRows as PressItem[][]).map((row) => (
        <div className="span-24 press last" key={row[0]!.image}>
          {row.map((item, index) => (
            <div className={index === 3 ? 'span-6 last' : 'span-6'} key={item.image}>
              <Clipping item={item} />
            </div>
          ))}
        </div>
      ))}
    </Page>
  )
}
