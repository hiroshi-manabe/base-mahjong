# Standing illustrations and reactions

The built-in ImageGen tool produced the standing illustrations and the new Tsukikage portraits. The inputs were illustrations from this project. The final WebP files preserve the selected drawings. Rerunning the prompts will give different results.

- [Base artwork](../public/art/base/) · [Player selector](base-portraits.webp) · [Numbered SVG portraits](../src/games/numbered.js)
- [Tsukikage artwork](../public/art/tsukikage/) · [Guest book](tsukikage-portraits.webp) · [Original scene illustrations](tsukikage-art.md)
- [Score examples](tsukikage-reactions.webp) · [Display rules](mahjong-game-design.md#名札と演出の肖像)

## Base character builds

The [08 and 12 comparison](base-numbered-poses.webp) shows the two builds in the character book in Chromium at 1216 × 770. From top to bottom, the crops show the standing pose with all three reactions, riichi, a call, a win and yakuman. The [standing portraits](base-numbered-figures.webp) show the ten updated figures including 00 and the unlockable 18.

The original drawings below established the poses. In the [current set](../src/games/base/game.json), 00, 01, 03, 06, 09, 11, 12, 14, 15 and 18 use the lighter build. The four [action panels](../src/games/base/art/) have a second set of drawings with their own number positions. The small SVG portraits use narrower shoulders and arms with the same head sizes, numbers and reaction marks. The artwork is selected by player ID, independently of the recording. See the [authoring example](game-customization.md#番号入りの人物画像).

### Standing portrait edits

The built-in ImageGen tool used the [earlier standing portraits](https://github.com/hiroshi-manabe/base-mahjong/tree/ce3fd6a/public/art/base) side by side in the order shown. Each figure was exported separately as a transparent 400 × 800 WebP.

Use the shared paragraph followed by the instruction for the corresponding input sheet, separated by one space.

> Use case: precise-object-edit. The attached sheet is our original Base Mahjong standing character artwork. Edit the build of every figure in place. Each is a faceless adult woman of ordinary, gently feminine build, as if a woman with short hair put on plain opaque white full-body tights covering everything from head to toes, including the face and hands. All hair is fully hidden by the smooth hood. Retain the blank rounded head with slight chin and bold black two-digit number printed once on its front. No visible hair, facial features, ears, ribbons, accessories or costume details. Give them distinctly narrower gently sloping shoulders, slimmer relaxed upper arms, forearms and wrists, softer simple legs, modest subtle natural contours. Remove the muscular look and all muscle lines, especially the chest, shoulders and abs. Keep the torso and pelvis as smooth uninterrupted fabric with no anatomical details. Modest, simplified, friendly game mascots. Match the reference Japanese manga style precisely, with the same pale cool-gray fill for white fabric, flat gray cel shadows, crisp variable-weight black ink contour, and simplified rounded feet. Preserve each original gesture, stance, head angle, number, prop and framing. Separate full-length figures from crown to soles in a single evenly spaced row on a truly transparent background, centered in their equal-width columns with safe margins including all fingers, props and feet. No floor, shadows outside the figures, dividers, effects, or other text.

**00, 01, 03**

> Wide 3:2 sheet, three figures. Left to right: "00" cradles one ivory mahjong tile with amber back in both hands at waist level, "01" holds one ivory mahjong tile with amber back near her shoulder with her other arm relaxed down, "03" holds a slim white riichi stick with a single red dot between her fingers next to her head with her other hand on her hip.

**06, 09, 11**

> Wide 3:2 sheet, three figures. Left to right: "06" stands quietly with both hands behind her back, "09" examines one ivory mahjong tile with amber back held between finger and thumb with her other hand on her hip, "11" thinks with one hand under her chin and the other arm folded beneath.

**12, 14, 15, 18**

> Wide 2:1 sheet, four figures. Left to right: "12" displays one ivory mahjong tile with amber back on an open palm with her other arm down, "14" inspects one such tile held in both hands, "15" shows a matching pair holding one such tile in each hand near her shoulders with one knee bent, "18" raises one such tile overhead while making a fist at waist level.

### Action panel edits

For each panel, the built-in ImageGen tool used a copy of the original drawing scaled to fit 768 × 512, with an empty face. The game places the number at runtime. Use the shared paragraph followed by the instruction for the corresponding panel, separated by one space.

> Edit this original Japanese mahjong manga game panel in place. Keep this exact composition, illustration language, perspective and aspect ratio. Redraw the same pose as the female counterpart of the numbered character. Imagine an ordinary adult woman with short hair tucked entirely under a smooth plain matte white full-body costume covering absolutely everything including head, hands, and neck, shaded light gray exactly as the input. She has a softly rounded, slender build, slim wrists, smooth arms and small gently sloping shoulders, a simple unbroken torso and a slim neck. No bodybuilder muscles, no bulging biceps, no anatomical grooves, no cleavage or chest detail, no seams. Keep it restrained and nonsexualized, a very simple grayed white athletic mascot. No visible hair, no ribbons or accessories. Her head is the same size and in the SAME PLACE as the reference, a BLANK completely featureless light-gray oval with a slightly rounded chin. NO eyes, nose, mouth, ears, or numbers. We will place her number ourselves. Keep the same bold variable-weight black manga outlines, minimal flat pale gray cel shadows, solid white background, black speed lines. No lettering or watermark.

**[riichi](../src/games/base/art/slim-riichi.webp)**

> Very wide cinematic 2.5:1 horizontal strip. Preserve the huge blank white left third. Head slightly cropped at top. Slender gloved fingers of one hand at the right putting a single white riichi stick down on the teal tabletop, other arm bent against table. Keep single straight horizontal white stick with a red dot. Make the arms slimmer and more graceful while retaining the original ink simplicity.

**[call](../src/games/base/art/slim-call.webp)**

> Landscape 3:2 dramatic foreshortening. Keep left white field empty, the head on the right and the teal table below. The slim foreground hand is coming down toward the camera with a single ivory tile with a golden back, grasped between thumb and forefinger, the other fingers naturally curled back. Her other slender arm at the right supports her weight with one small splayed hand on the table.

**[win](../src/games/base/art/slim-win.webp)**

> Landscape 3:2 winning pose. Particularly important: a gentle shoulder with no deltoid markings, fine gloved fingers poised over exactly one golden-backed tile, hand and forearm slim and foreshortened from viewer's left. Check the number of fingers carefully. Keep the existing low row of tiles along the bottom and the narrow teal strip.

**[yakuman](../src/games/base/art/slim-yakuman.webp)**

> Landscape 3:2. An exuberant victory, leaning back in celebration, both slim arms raised with clenched fists, the nearer fist at upper right and the far fist at upper left of the head, same dynamic foreshortening but clearly lighter build. Make the smooth upper body and gently curved midsection free from black interior muscle lines. Keep the black burst and gold paper confetti. Preserve the narrow teal strip at the bottom. No tiles, no lightning.

## Original Base drawings

The following prompts describe the [first set](https://github.com/hiroshi-manabe/base-mahjong/tree/ce3fd6a/public/art/base). The updated standing portraits above preserve each pose and number.

### Base 00

The original player avatar used 01 as its reference. The game renders 00 on the three portrait expressions and four action illustrations.

> Create the player’s standing figure in the same gray manga style as 01. Give the faceless figure a bold black 00. Stand facing forward with feet slightly apart and both hands gently supporting a single ivory mahjong tile with an amber back at waist height. Show the whole figure against transparency.

### Base 01

The reference was the [winning pose](../src/games/base/art/win.webp) with the 01 number applied by the game. The original standing figure was the reference for the other numbered players. The first three small portraits shared the outlines designed for 01, with live SVG lettering for each player.

> Use case: illustration-story. One new full-length standing character sprite (立ち絵) for a Japanese riichi mahjong character selection screen. The input is our existing in-game winning cut-in for 01, used only to match this character's identity, proportions of the head, lettering, hands, gray values and graphic manga drawing style. Draw the same figure in a new, calm standing pose, full silhouette from crown to soles, in a tall portrait format, clean transparent background. No UI, no speed lines, no table, no ground, no shadow outside the silhouette.
> 01 is the balanced all-rounder, quiet and assured. A Japanese shirohage archetype, smooth completely featureless round head with a slight chin, no eyes, mouth, nose, hair or ears. Precisely one large bold black sans-serif '01' across the front of the head in the same style as the reference, only text. Seamless opaque light cool-gray stylized simplified athletic mannequin figure, no skin detail, no exposed anatomy, plain gray legs flowing into simplified rounded feet. Natural standing pose with a slight weight shift to one leg, torso turned just a little, head oriented toward the viewer. A bent arm holding ONE small ivory mahjong tile with bamboo-gold back delicately at shoulder level, well separated from the face. Other arm hangs relaxed, hand loosely curled. No action effect.
> Professional clean Japanese manga inks with a bold variable-weight black silhouette, graceful tapered interior lines and simple hard-edged pale gray cel shadows, mostly light gray. Aim for an appealing clear restrained silhouette at small sizes. No 3D plastic gloss, no gradients, no scenery or other elements, no facial features. Show the entire character, including both feet and all fingers, modest clear margin on all sides.

### Base 02–16

Keep the original 01. Use the last three panels of the first sheet and all panels of the remaining sheets. The 400 × 800 WebP files have transparent backgrounds. Each includes its own number.

Use the shared paragraph followed by one of the four instructions below, separated by one space.

> Use case: illustration-story. Asset: a single production sprite sheet with four isolated standing characters, edge to edge WIDE 2:1 transparent canvas. This is the same game as the attached Base Mahjong 01. Draw 4 new figures in the exact style of this reference, the faceless monochrome adult mannequin with prominent 2-digit number on head. Four FULL LENGTH characters side by side on a TRANSPARENT BACKGROUND. No panels, no scenery or lines between them, no shadow, no frame or graphic effects. EACH takes one EQUAL QUARTER of the canvas width, centered at 12.5%, 37.5%, 62.5% and 87.5% respectively. Even spacing and height, no touching between figures. Show all four characters from top of head to feet, leave a narrow safe margin. Energetic but natural standing poses for a character picker. Japanese manga. Light gray opaque seamless featureless athletic unisex mannequins with no clothing detail, NO exposed anatomy, simple cel shadows and variable black brush outline on LIGHT gray. NO muscles delineated below the waist. No faces at all, no eyes or hair, no nose. Gray round heads with a slight chin, facing viewer or 3/4 toward viewer, with ONLY the correct two digit number printed once in large very clear black bold geometric sans serif on each forehead as in the provided reference. No other numbers or text in image. Small ivory mahjong tiles with a golden bamboo backing if specified, no other props.

**01–04**

> Left to right EXACT numbers: "01", "02", "03", "04". 01 holds a tile up as in reference, 02 eager leans forward making a beckoning gesture, 03 confident about to declare riichi holding a slim white scoring stick with a red dot between fingers, 04 defensive and reserved with arms crossed.

**05–08**

> Left to right EXACT numbers: "05", "06", "07", "08". 05 proud, one hand on hip and a mahjong tile in other hand, chin lifted. 06 quiet strategist hands behind back. 07 competitive, clenched fist close to shoulder. 08 enthusiastic conversational gesture with upturned palm.

**09–12**

> Left to right EXACT numbers: "09", "10", "11", "12". 09 scrutinising a small mahjong tile between finger and thumb. 10 relaxed spontaneous, hands behind head, elbows slightly out. 11 weighing options with hand under chin, other arm folded beneath. 12 calm, concentrated, palm open displaying a single small golden backed mahjong tile.

**13–16**

> Left to right EXACT numbers: "13", "14", "15", "16". 13 leaning forward slightly, clenched fists by sides, strong and determined. 14 composed, two hands delicately together in front, inspecting one tile. 15 playful, holding one white mahjong tile in each hand near shoulders, like showing off a matching pair. 16 laid back, one hand on opposite arm, legs crossed at the ankle.

### Base 17–18

Use the same 01 reference and gray palette as above. For the two story guests, use a square sheet with two isolated figures side by side. Export each figure with transparency as [17](../public/art/base/17-standing.webp) and [18](../public/art/base/18-standing.webp). The game supplies the matching numbers on portraits and action illustrations.

> Left to right EXACT numbers: “17”, “18”. 17 the speed specialist eagerly stepping forward, bent arm with fingertips pointing ahead like a sprinter about to move, the other arm swings back. 18 calm but daring, chin lifted, raising a single ivory mahjong tile with golden bamboo back in one hand as if victory is in reach, a clenched fist at waist.

## Tsukikage player avatar

ImageGen produced two 1536 × 1024 sheets for the player-only `wayfarer`. The ivory mask with a gold crescent, indigo hood and embroidered waves distinguish this avatar from the guest [旅人](../public/art/tsukikage/traveler-face.webp). The mask stays blank. The angle of the head, the hand on the brim and the lighting convey the reaction.

1. The first sheet used [Ayano’s win](../public/art/tsukikage/ayano-win.webp) and [the fox’s yakuman](../public/art/tsukikage/fox-yakuman.webp) as style and pose references. The [portrait](../public/art/tsukikage/wayfarer-rest.webp), [call](../public/art/tsukikage/wayfarer-call.webp), [win](../public/art/tsukikage/wayfarer-win.webp) and [yakuman](../public/art/tsukikage/wayfarer-yakuman.webp) use the [same crop positions as the guests](tsukikage-art.md#portrait-call-and-win-sheets). The [neutral face](../public/art/tsukikage/wayfarer-face.webp) uses the portrait crop.
2. The second sheet used the first sheet and [the snow maiden’s riichi](../public/art/tsukikage/snow-riichi.webp) as references. The left panel contains the [standing pose](../public/art/tsukikage/wayfarer-standing.webp) by the lake. The [riichi strip](../public/art/tsukikage/wayfarer-riichi.webp) sits above the [raised brim in sunlight](../public/art/tsukikage/wayfarer-happy.webp) and [bowed head in rain](../public/art/tsukikage/wayfarer-sad.webp).

## Tsukikage reference order

Arrange the existing `*-rest.webp` paintings in a four-by-four contact sheet, in the following order from left to right. Both sets of prompts use this sheet. The in-game order differs.

| Row | First | Second | Third | Fourth |
| --- | --- | --- | --- | --- |
| 1 | ayano | bear | calico | crane |
| 2 | fox | kingfisher | kotone | otter |
| 3 | owl | rabbit | raven | snow |
| 4 | stag | tanuki | traveler | wolf |

## Tsukikage standing figures

Each sheet contains one row of the reference. Crop inside the seams, retaining the painted scenery. Export each panel at 400 × 800.

Use the shared paragraph followed by one of the four instructions below, separated by one space.

> Use case: illustration-story. New ultrawide 2:1 Japanese game character sprite sheet. EXACTLY FOUR separate equal-width contiguous vertical paintings placed side by side in a SINGLE horizontal row, no gutters or borders. Each painting fills exactly one quarter of the width. The input is a 4x4 reference index of faces. Use ONLY the specified row. Draw a beautiful new standing full-body illustration for each of these four different members of a lakeside inn. Keep each character's face, colors, species, clothes, expressions, and accessories from the reference row. Classic Japanese illustrated game art, extraordinary detail, rich painterly sumi ink and gouache on washi, ornamental textile patterns, careful golden rim light and elegant flecks of gold. Warm low moonlit Edo-period lakeside atmosphere. Each character wears a traditional Japanese kimono tied with obi, including the anthropomorphic animals with natural animal heads, standing upright on two legs. Each in their own distinct, calmly poised, relaxed stance, turned three-quarters. Each character stands inside their own portrait panel with a softly painted atmospheric lake, mountain or lanterns behind, distinct original portrait background color and costume. No printed text or symbols or frames. Show the ENTIRE figures with their feet and head, ears or antlers safely within panel and with air on all sides, no overlaps. Each figure exactly centered in its own narrow 1:2 rectangle, faces clear.

**Row 1**

> Use row ONE (top row) of the reference. Left to right in this exact order: Ayano the confident mature black-haired female indigo dyer in an indigo work kimono with violet blossom hairpin holding a length of hand-dyed cloth; a huge burly black bear charcoal maker in deep rust red and gold brocade, carrying a bundle of firewood; a mischievous tricolor calico cat in purple plum blossom kimono with tassel and paw holding a small tea tray; a graceful red-crowned white crane dancer in pale blue floral kimono with flowing sleeves holding an ivory dance fan.

**Row 2**

> Use row TWO (second from the TOP) of the reference. Left to right in this exact order: a radiant red fox innkeeper in black and gold maple brocade, red cord and golden bell, carrying a lit Japanese paper lantern; a kingfisher in sapphire and gold with a LONG straight pointed beak, orange cheek and turquoise feathers, holding a bamboo fishing rod and a small fish basket; Kotone, elegant adult court lady wearing deep crimson floral kimono, straight long black hair with bangs and red camellia, holding an ornate Japanese koto harp standing vertically beside her; a cheerful brown river otter angler with an orange scarf and teal robes, coil of rope and wicker creel.

**Row 3**

> Use row THREE (third from TOP) of the reference. Left to right in this exact order: a watchful great horned owl in black and ocher robes, thick tassel, holding a lantern; a lively courier white rabbit with long upright ears, red knot, golden bell and scarlet kimono, running with a sealed letter; an imposing black raven antique merchant with a gold hoop earring in purple and gold brocade, holding a small bronze handmirror beneath a red sun; a serene snow maiden, pale skin, long silver hair with ice hairpin, flowing pale silver and blue kimono, snowflakes.

**Row 4**

> Use row FOUR (bottom) of the reference. Left to right in this exact order: a noble old stag incense master with prominent wide antlers in deep russet brocade carrying a smoking incense burner; a chubby cheerful Japanese tanuki merchant in yellow-gold kimono, carrying rolls of fabric; a handsome scruffy adult traveling gambler with dark hair ponytail, goatee, shadowed eyes, wearing a large conical straw hat and teal haori with a brown flask on his hip; a proud silver wolf ferryman in indigo with a white rope over his shoulder, holding a long wooden oar upright.

## Tsukikage reactions

Keep the original `*-face.webp` for the neutral portrait. Each reaction sheet contains all sixteen guests. Crop each selected cell inside the seams and export at 216 × 216. Choose one happy and one sad portrait for each guest.

| State | Sheet | Guests |
| --- | --- | --- |
| Happy | Joy | bear, kingfisher, otter, raven, tanuki, wolf |
| Happy | Quiet pleasure | Remaining ten |
| Sad | Sorrow | crane, kotone, rabbit |
| Sad | Regret | Remaining thirteen |

Use the shared paragraph followed by one of the four instructions below, separated by one space.

> Use case: illustration-story. Art for an original Japanese riichi mahjong game. This is a production sprite sheet. Edit the provided reference contact sheet, retaining EXACTLY its 4 columns by 4 rows, same characters in the exact same cells, but with expressive, unmistakable emotional changes. Full bleed, no text, no gutters, no grid lines or frames, no rounded corners. Square canvas. Every cell a square close-up avatar with face large, centered, collar visible. Reproduce each character's species, coat markings, kimono, accessories, gender, original fine detailed Japanese brush-and-ink illustrated style, gold highlights, rim light, textured background. No new characters. Keep the portraits distinct. No speech balloons or emoji. Make the expressions visually readable even at 30 pixels. Birds with real beaks, no human mouths. Row 1 left to right: Ayano the black-haired woman in indigo with a violet hairpin, black bear in red, tricolor calico cat, white red-crowned crane in pale blue. Row 2: red fox on vermilion, teal kingfisher bird with long straight beak, young adult Kotone with blunt bangs and red camellia, otter with orange scarf. Row 3: great horned owl on ochre, white rabbit with red knot, raven with gold earring against a red sun, silver-haired snow woman with ice hairpin. Row 4: mature antlered stag, raccoon dog in gold, adult male traveler with goatee and straw hat, silver wolf with blue eyes and white rope.

**Joy**

> All sixteen have just won their hand and look very HAPPY. Tilt heads back or up, lift ears, expressive joyous crescent eyes, wide bright open-mouthed laughter, big smiles and delighted expressions, birds tilt their beaks up and open them in victorious songs with closed happy eyes, all 16 show unmistakeable joy. Warm radiant textured backgrounds, gold flecks of light.

**Quiet pleasure**

> The 16 have all won their game, happy and pleased. This is the quieter, more sophisticated players' reaction set. Keep their personalities. No laughing. Gold flecks scatter in a luminous warmly backlit flourish. Ayano smiles with her eyes crinkled shut, lips upturned. Bear grins with a paw behind his head. Calico cat licks a paw and winks. Crane looks upwards gracefully with a gently curved neck and pleased closed eye. Fox a sly knowing grin, eyes crinkled shut. Kingfisher whistling proudly beak angled up. Kotone stifles her delighted smile with sleeve over mouth. Otter winks mischievously. Owl tilts head with closed eyes in a pleased hoot. Rabbit flaps ears, lifts paws. Raven gives an approving wink. Snow woman shows small but warm smile with closed eyes. Wise old stag closes eyes in satisfaction head raised. Tanuki grinning merrily. Traveler lifts brim of straw hat with a hand and grins handsomely. Wolf tilts his head to the sky in triumph. Match the original layout exactly.

**Sorrow**

> This is the SAD expression sheet. All sixteen have just lost a hand they badly wanted to win. Every head BOWED, downcast eyes or tightly shut, unhappy frowning brows, corners of mouth down, ears flattened, birds' beaks tilted far down to the chest, crest feathers drooping, shoulders slumped, an occasional glistening tear in the corner of an eye. Unmistakable sorrow, please avoid smiles or anger. Cool moody lighting on the same characters. Smoky blue shadows across upper face and somber muted blue gray textured backgrounds. Strong clear silhouettes.

**Regret**

> The 16 have all lost this hand in a mahjong game. Each distinctly expresses FRUSTRATION, dismay or regret at their mistake with their unique gesture. No tears or crying, understated. Wistful blue dusk across the backgrounds and shade over their eyes. Furrowed expressions with heads down, strong varied silhouettes easily distinguished from the neutral poses. Ayano regrets the decision, hand to temple. Bear grimacing with paw rubbing his forehead. Calico sulky looking away, ears folded. Crane neck tucked into feathers. Fox paw or kimono sleeve hiding face ruefully, ears folded. Kingfisher bristling feathers. Kotone shaking her head. Otter clenches teeth. Owl scowls downward. Rabbit shocked, long ears hanging. Raven raises a black wing at its face. Snow woman looks away with head lowered. Old stag rubs chin. Tanuki looks shocked and scratches his head. Traveler PULLS STRAW HAT BRIM DOWN TO HIDE HIS EYES with one hand in defeat. Wolf turns to the side ears back, bares teeth. NO tears. Layout exactly as in input.
