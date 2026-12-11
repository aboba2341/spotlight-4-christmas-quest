# Christmas Picture Quest · Spotlight 4

A Christmas vocabulary game with 36 first-term words. Each round draws 12 cards across four groups. Practise with the picture dictionary, then earn three stars in What's Missing?, Christmas Shop, and Christmas Guests.

## Play

Open `index.html` in a browser. The illustrations, fonts, and recordings are bundled with the game.

To enable GitHub Pages, open **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/(root)**, then save.

## Content

The vocabulary is defined in `vocabulary.js`. The app uses the word in lowercase with spaces replaced by hyphens as its asset ID. Each vocabulary entry has `word.mp3`, `find.mp3` and `guest.mp3` in `assets/audio/<id>/`. The recordings use the British English Daniel voice at a slower pace for primary-school learners.

The illustrations were generated with the built-in ImageGen tool. The prompts specified a snowy post office and toy workshop with a snowman postmaster, four winter guests, and individual picture-book objects and characters in warm gouache and coloured pencil. Fraunces and DM Sans are distributed under their included SIL Open Font Licenses.
