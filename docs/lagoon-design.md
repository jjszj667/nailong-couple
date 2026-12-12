# 快乐小屋 · 晴空与星夜

登录页和首页共用全景背景与两套画幅。右上角切换场景，偏好保存在本机。点击奶龙、左右划动或在聚焦后按方向键可以换动作。轮播开关与个人页共用。切到后台、角色离屏或开启系统减少动态时暂停自动切换。

「我的小屋」的轮播设置下方可以展开「奶龙小相册」，浏览 18 个新造型。点击造型或回忆相册中的照片进入大图。左右滑动、键盘方向键和两侧按钮都能换图。按 Esc 或关闭按钮返回。左上角保留原图入口。

## 风格与实现参考

从 [Stringers 风格库](https://stringers.io/en/styles/) 选取以下局部设计，按本站布局重新实现。

- [Pasture Glass](https://stringers.io/styles/cards/pasture-glass.md)　全幅风景、悬浮磨砂容器与按压下沉
- [Glass Trinket](https://stringers.io/styles/cards/glass-trinket.md)　白色镜面描边和标题下的黄色笔触
- [Peach Cumulus](https://stringers.io/styles/cards/peach-cumulus.md)　暖色积云、圆润标题与胶囊按压反馈
- [Honeyglass Rings](https://stringers.io/styles/cards/honeyglass-rings.md)　呼吸光环、透光胶囊与回弹
- [Airmail Perf](https://stringers.io/styles/cards/airmail-perf.md)　照片轻微错位，按下时摆正
- [Sorbet Tilt](https://stringers.io/styles/cards/sorbet-tilt.md)　薄荷、桃色和淡紫的层叠相片
- [Cumulus Tile](https://stringers.io/styles/cards/cumulus-tile.md)　云景和略带倾角的立体图标
- [Sherbet Sparkle](https://stringers.io/styles/cards/sherbet-sparkle.md)　星光点缀与半透明彩色晕染
- [Skyscape Quilt](https://stringers.io/styles/cards/skyscape-quilt.md)　按主题分区的场景入口
- [Wobble Drops](https://stringers.io/styles/cards/wobble-drops.md)　不同心情的颜色与表情配对
- [Sprout Knoll](https://stringers.io/styles/cards/sprout-knoll.md)　立体贴纸的底缘和景物层次
- [Posy Laurel](https://stringers.io/styles/cards/posy-laurel.md)　珊瑚粉纪念日数字和祝贺强调色

保留项目内的 MIT 许可液态玻璃引擎和表单组件。参考 [dpawlikowski/liquid-glass 的分层方式](https://github.com/dpawlikowski/liquid-glass/blob/main/src/core/liquid-glass.css)，用 SVG 位移、背景模糊、内侧高光与透明色组合大面积玻璃。滤镜只作用在边框层。浏览器不支持相应滤镜时保留渐变和描边。

## 本地验证

在开发模式打开 `/design-preview` 检查首页，打开 `/design-preview?lab=1` 单独验收控件。两者均只使用示例资料，生产环境不可用。运行 `scripts/verify-lagoon.mjs`、`scripts/verify-mobile-motion.mjs` 和 `scripts/verify-glass.mjs` 可检查场景、角色、相册、日历、登录控件与兑换交互。测试使用 Playwright 和本机 Edge，可通过 `NIWA_TEST_URL` 指定本地站点，通过 `NIWA_PLAYWRIGHT_PATH` 指定已安装的 Playwright。

## 排版参考

- [Memos](https://github.com/usememos/memos/blob/main/web/src/pages/Home.tsx) 将编辑入口放到记录之前。小屋先显示当天的签到与心情，过往记录按需展开。
- [Homepage](https://github.com/gethomepage/homepage/blob/dev/src/components/services/group.jsx) 的分组和折叠结构用于收纳低频入口。
- [Day One](https://dayoneapp.com/releases/major-navigation-update-with-journals-more-tab/) 将常用导航和更多功能分离。

## 站内公告

本次公告随代码发布，内容见 `lib/site-release.ts`。登录页可主动打开，登录后按本机浏览器和账号记忆已读。数据库内的公告仍由原后台管理，未读强制公告优先。更新日志按发布日期合并，同版本优先采用后台记录。

## 图像来源及生成提示

使用内置 imagegen。横屏晴空为原创场景。星夜和竖屏参考同一场景生成。人物参考用户提供的两张截图，每组按 3 × 2 排列，分别导出为 512 × 512 透明 WebP。

### `public/nailong/lagoon.webp`

Create a wide 16:10 full-bleed background artwork, beautiful premium 3D animated feature quality. A happy romantic dreamy pastel sky above a luminous turquoise shallow lagoon in a miniature toy world. Big fluffy ivory and blush peach cotton cumulus cloud banks framing the left and right, gradient sky azure at top to warm creamy near horizon, delicate warm sunrise rim light. Horizon at 66% height, rippling opalescent aqua water below with beautiful natural pastel pink and golden sunshine reflections and glints. At far left edge, near x=9% y=65%, a tiny whimsical ivory cottage with apricot curved roof, heart window, two rounded mint trees on a very small grassy rocky island with tiny daisies. Distant soft periwinkle rounded island hills. A single very small pink heart shaped hot air balloon with tiny golden woven basket in distant sky near x=48% y=22%, just a few little glossy iridescent soap bubbles near the outer edges, and a couple of very small golden 3D puffy stars hanging in sky catching light. Bottom outer corners have very soft out-of-focus pink and ivory flowers and mint leaves framing a little of the water. Leave the main central 74% wide area airy, quiet and open sky above water for later foreground compositing. Stylish and magical, clean high-end kawaii 3D art direction, cinematic, luminous and light filled, serene blue sky predominates, realistic soft caustics, clean polished shapes. No characters, NO typography, no logos, no UI elements, no overlay, no border.

### `public/nailong/starlight.webp`

Use this image as the source artwork. Re-light this exact 16:10 scene for a luminous romantic starry blue-hour NIGHT, preserve the composition and geometry, every feature and the open uncluttered central area. Cinematic deep indigo sky melting to periwinkle lavender, soft blush pink light on the horizon, a fine scatter of tiny stars in the sky, a small soft golden crescent moon instead of the sun a little higher up. The cottage window and hot air balloon glow amber, flowers lit by little golden fireflies and luminous soap bubbles. Turquoise bioluminescent glints and moon reflections in the deep blue lagoon, fluffy lavender clouds with glowing pink rims. High-end premium polished 3D kawaii miniature art. Gentle, cozy, magical, legible night. No people, text or UI.

### `public/nailong/lagoon-portrait.webp`

Recompose the supplied 3D landscape as a tall 9:19 portrait phone wallpaper. Keep its full miniature toy cottage at the far LEFT edge on tiny island against peach clouds at y=46% with the roof at y=36%, sun near the water horizon at y=48%. Small heart balloon up at x=80%, y=18%. Two tiny stars and soap bubbles near the side edges. Fill middle with open clear soft sky blue, framed only at edges by fluffy clouds. The bottom half should be luminous turquoise water with shimmering reflections, a few out of focus pink and white flowers framing the two bottom corners. Preserve the clean 3D polished animation aesthetic, dreamy, romantic, happy. No people, words, UI or logos.

### `public/nailong/starlight-portrait.webp`

Use this image as the source artwork. Re-light this exact 9:19 portrait phone scene for a luminous romantic starry blue-hour NIGHT, preserve the composition and geometry, every feature and the open uncluttered central area. Cinematic deep indigo sky melting to periwinkle lavender, soft blush pink light on the horizon, a fine scatter of tiny stars in the sky, a small soft golden crescent moon instead of the sun a little higher up. The cottage window and hot air balloon glow amber, flowers lit by little golden fireflies and luminous soap bubbles. Turquoise bioluminescent glints and moon reflections in the deep blue lagoon, fluffy lavender clouds with glowing pink rims. High-end premium polished 3D kawaii miniature art. Gentle, cozy, magical, legible night. No people, text or UI.

### `public/nailong/lagoon-poses/{proud,cuddle,yes,no,pillow,rest}.webp`

Re-create the six poses of 奶龙 (Nailong) from these two user reference screenshots, as a clean production-quality transparent 3D character sticker sprite atlas. LANDSCAPE aspect ratio exactly 3:2, grid of THREE columns and TWO rows of equal square cells, on one transparent background. No visible grid, no borders, no text, no interface elements, no scenery, no floor. IMPORTANT: one complete character per square cell, centered, ENTIRE bodies including feet inside each cell with generous empty 10 percent transparent margin all around every figure. Keep each pose completely separate. Use the precise sweet, calm face and proportions of the reference, soft plush velvety yellow skin with soft warm bounced studio lighting, simple upright chunky rounded pear shaped head merging into round plump belly, big dark round glossy black button eyes with gold rims and tiny reflections, tiny thin line closed smile, short thick arms, little fingers, two short stubby feet. No nose. Not an open mouth. Top row from left to right: 1) arms folded gentle smile as in first screenshot; 2) standing holding a shiny red heart with two hands in front of belly, sweet quiet smile; 3) tilting head, wearing a yellow bow on top, holding round mint green paddle with white checkmark to the RIGHT of its face. Bottom row from left to right: 4) concerned with yellow bow, holding round coral red paddle with white X to LEFT of its face; 5) standing hugging ivory pillow; 6) full body reclining on its side with head propped on its hand, relaxed quiet smile. No cropping of any character, no cast shadow or white outlines.

### `public/nailong/lagoon-poses/{hello,letter,snap,rice,date,cheer}.webp`

Create SIX NEW poses of this same 奶龙 (Nailong) using the first two screenshots for character and the last image for the exact layout, character features and production quality. Transparent 3D sticker sprite atlas. Preserve the soft plush velvety yellow skin, chunky plump pear body flowing from rounded head, very short legs, stubby arms and glossy black circular eyes with gold rims and tiny highlight, tiny closed smile. Exactly 3 columns by 2 rows of equally sized invisible SQUARE cells in one 1536x1024 landscape image. All six characters full body, centered with all props and feet fully contained, 10 percent clear margin in each square cell. Transparent without background, no glow, no shadow. TOP LEFT: greeting us in a dynamic welcoming pose, one foot raised, one arm waving high, the other arm out to the side, head tilted, cute gentle smile, leaning 12 degrees playfully. TOP MIDDLE: offers a little white envelope with a red heart seal to us, shy blush. TOP RIGHT: holding a mint green retro camera and winking, taking a photo. BOTTOM LEFT: sitting cross legged holding bowl of rice with egg, chopsticks in other hand. BOTTOM MIDDLE: holding a chunky little pink desk calendar with heart on white page (no letters or numbers). BOTTOM RIGHT: jumping up in excitement with eyes squeezed shut, two arms raised and tiny golden stars. Each pose distinct. No clothes. Transparent background. No dividing lines, no text, no scenery.

### `public/nailong/lagoon-poses/{map,treasure,surprise,dream,bubbles,book}.webp`

New 3D sticker sheet for 奶龙 (Nailong). Use the first two references for the actual body, the last for exact sprite layout. 1536x1024 landscape aspect ratio 3:2. EXACT 3 columns by 2 rows grid on a transparent background. Invisible evenly sized 512x512 square cells. Six distinct soft 3D renders of the SAME yellow rotund mascot with head and shoulders merging seamlessly into pear-shaped belly, tiny feet, closed line smile, black round shiny eyes with gold rims. Each pose and props completely inside its square with at least 10% transparent space on every side, no ground shadow, no outlines, no text, no logos, no dividers. Premium detailed soft velvety yellow plush texture, soft sunny studio lighting. NEW POSES: Top left: wears a little backpack and orange hiking hat, holding a folded illustrated map with a red location pin. Top middle: hugging an oversized shiny gold coin embossed with heart between hands. Top right: peeking delightedly from inside a pink gift box with cream satin ribbon bow. Bottom left: wearing a tiny blue striped sleepy nightcap, lying asleep on his belly cuddling a star, closed eyes. Bottom middle: gently blowing iridescent floating soap bubbles through a little pink bubble wand. Bottom right: reading a little open lavender storybook in both hands, small round glasses. Full bodies and feet. Exactly these six, transparent.
