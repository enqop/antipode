// New: we greet people in their own language.
const HELLO = {
  CL: 'Buenas noches', PE: 'Buenas noches', AR: 'Buenas noches', MX: 'Buenas noches', ES: 'Buenas noches',
  BR: 'Boa noite', PT: 'Boa noite', US: 'Good evening', GB: 'Good evening', AU: 'Good evening', DE: 'Guten Abend',
};

export default {
  async fetch(request) {
    const hello = HELLO[request.cf.country];
    return new Response(`${hello.toUpperCase()}! Come and see the stars.`);
  },
};
