import { sunIsDown } from './sun.js';

export default {
  async scheduled(controller, env) {
    // The sensor in the dome says "open" or "closed".
    const dome = await (await fetch('https://dome.example/')).text();
    const dark = sunIsDown(new Date(controller.scheduledTime));

    // Write here: what should the dome do?
  },
};
