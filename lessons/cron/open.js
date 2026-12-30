export default {
  // Nobody asks for this. The clock calls it.
  async scheduled(controller, env) {
    await fetch('https://dome.example/open', { method: 'POST' });
    console.log('The dome is open');
  },
};
