import type { RestLine, RestVoice } from './rest-lines';

/** Native gives each recording a number, the web an address. */
export const SOURCES: Record<RestVoice, Record<RestLine, unknown>> = {
  amelia: { ten: require('../../assets/voice/rest_amelia_ten.wav'), next: require('../../assets/voice/rest_amelia_next.wav') },
  samara: { ten: require('../../assets/voice/rest_samara_ten.wav'), next: require('../../assets/voice/rest_samara_next.wav') },
  hope: { ten: require('../../assets/voice/rest_hope_ten.wav'), next: require('../../assets/voice/rest_hope_next.wav') },
  jessica: { ten: require('../../assets/voice/rest_jessica_ten.wav'), next: require('../../assets/voice/rest_jessica_next.wav') },
  jamie: { ten: require('../../assets/voice/rest_jamie_ten.wav'), next: require('../../assets/voice/rest_jamie_next.wav') },
  archer: { ten: require('../../assets/voice/rest_archer_ten.wav'), next: require('../../assets/voice/rest_archer_next.wav') },
  cap: { ten: require('../../assets/voice/rest_cap_ten.wav'), next: require('../../assets/voice/rest_cap_next.wav') },
  akeem: { ten: require('../../assets/voice/rest_akeem_ten.wav'), next: require('../../assets/voice/rest_akeem_next.wav') },
};
