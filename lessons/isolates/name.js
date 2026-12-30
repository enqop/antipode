let visitor;

export default {
  async fetch(request) {
    visitor = new URL(request.url).searchParams.get('name');

    // Ask the weather service. This takes a moment.
    const weather = await fetch('https://weather.example/quieto');
    const { sky } = await weather.json();

    return new Response(`Hello ${visitor}, the sky is ${sky}.`);
  },
};
