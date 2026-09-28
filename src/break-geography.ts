import {initialBreakRecord} from './initial-breaks';
import type {BreakId} from './break-profile';
/** Reference-informed visual identity. Scale and positions are fitted to the
 * game's wave coordinates, not georeferenced coastline/bathymetry. */
export const BREAK_GEOGRAPHY:Record<BreakId,{description:string;clarity:number;fog:number;source:string}>={
 ...initialBreakRecord((_,d)=>({description:d.description,clarity:d.clarity,fog:d.fog,source:d.source})),
 cloudbreak:{description:'Offshore coral platform, deep exit channel, Tavarua and Namotu island silhouettes.',clarity:1,fog:0x166b79,source:'https://www.namotuislandfiji.com/surf-break/cloudbreak/'},
 jbay:{description:'Layered rock shelves, sand pockets, coastal dunes and the low-rise Jeffreys Bay waterfront.',clarity:0,fog:0x31535c,source:'https://www.jbaysurfview.com/when-to-go/'},
 snapper:{description:'Traced from your aerial: Snapper and Point Danger, compact Rainbow Bay, Greenmount, broad Coolangatta Beach and Kirra’s angled Big Groyne.',clarity:.45,fog:0x247d86,source:'https://gchaveyoursay.com.au/snapper-rainbow/widgets/446146/photos/119370'},
 hts:{description:'Katiet’s palm-fringed cove, village roofs, coral platform and boats scattered outside the lineup.',clarity:1,fog:0x167c87,source:'https://www.htsresort.com/service/hts-lances-right/'},
 'desert-point':{description:'Bangko-Bangko’s curved fringing reef and shallow grower point, beneath tawny hills, coastal huts and palms.',clarity:1,fog:0x187c8e,source:'https://www.surfer.com/culture/drained-at-desert-point'},
 teahupoo:{description:'Teahupoʻo’s hooked reef corner and Havae pass, lagoon, creek mouth, PK0 carpark and footbridge below Tahiti Iti.',clarity:1,fog:0x126e86,source:'https://science.nasa.gov/earth/earth-observatory/tahitis-heavy-waves-150079/'},
};
