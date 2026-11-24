import {loadDriver} from '../../tools/mocap/driver';
const {clips}=await loadDriver();console.log(clips.map(c=>c.name+':'+c.duration.toFixed(2)).join(' '));
