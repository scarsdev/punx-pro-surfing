/** Original vector wave: layered water, a curling lip, foam and drifting spray. (Free Surf's wave height picker,
 * sized by the swell in free-surf-height-modal.ts; restored Oct 14 at the user's request, over a cream line drawing.) */
export const freeSurfHeightWave=`<div class="height-wave-scene" aria-hidden="true"><div class="height-wave-size">
<svg class="height-wave-art" viewBox="0 0 720 320" fill="none" xmlns="http://www.w3.org/2000/svg">
 <defs>
  <linearGradient id="height-water" x1="335" y1="54" x2="360" y2="305" gradientUnits="userSpaceOnUse"><stop stop-color="#67ffe4"/><stop offset=".3" stop-color="#0addd3"/><stop offset=".65" stop-color="#008de0"/><stop offset="1" stop-color="#153caa"/></linearGradient>
  <linearGradient id="height-lip" x1="420" y1="65" x2="407" y2="239" gradientUnits="userSpaceOnUse"><stop stop-color="#b3fff0"/><stop offset=".35" stop-color="#1be9d5"/><stop offset="1" stop-color="#078be0"/></linearGradient>
  <linearGradient id="height-base" x1="360" y1="235" x2="360" y2="319" gradientUnits="userSpaceOnUse"><stop stop-color="#0df3e1"/><stop offset="1" stop-color="#0d55b8" stop-opacity="0"/></linearGradient>
 </defs>
 <path class="height-wave-ripple" d="M8 299C94 280 124 301 186 273C250 242 291 275 350 280C411 289 450 254 510 271C579 290 623 280 712 303L712 320H8Z" fill="url(#height-base)"/>
 <g class="height-wave-body">
  <path d="M12 300C136 303 208 256 248 183C281 113 311 53 391 47C449 39 508 72 507 116C507 148 479 164 455 151C437 141 438 123 450 118C457 130 468 133 472 122C478 102 447 91 424 105C377 130 366 184 390 224C425 281 552 298 708 304C503 319 229 316 12 300Z" fill="url(#height-water)" stroke="#36d7f5" stroke-width="2"/>
  <path d="M246 273C275 238 283 187 310 134C335 85 375 54 422 61C374 86 350 149 353 204C355 253 381 282 423 298C349 291 297 306 246 273Z" fill="#1382d7" opacity=".5"/>
  <path d="M325 289C308 241 320 184 344 133C365 87 392 64 430 65C476 69 508 102 490 131C479 146 459 144 456 129C470 145 487 114 463 103C416 80 380 151 383 188C385 231 421 261 461 275C400 274 364 248 359 211C350 253 369 278 386 297Z" fill="url(#height-lip)"/>
  <g stroke="#74fff2" stroke-linecap="round" opacity=".55">
   <path d="M147 288C243 266 257 218 286 164M209 291C284 260 272 177 330 111M276 297C309 265 287 203 338 132M324 291C312 243 333 195 347 177M407 278C445 296 489 299 526 300" stroke-width="2"/>
   <path class="height-wave-flow" d="M113 293C260 284 249 159 327 93M248 298C304 274 286 165 361 102M346 294C320 237 349 149 382 119M398 263C440 292 512 299 607 302" stroke-width="3"/>
  </g>
  <g class="height-wave-foam">
   <path d="M238 199C264 159 272 130 294 102C327 58 362 42 400 44C445 39 485 63 500 89C484 72 475 81 462 74C449 64 437 73 426 63C413 55 406 68 394 62C380 53 376 73 362 70C348 67 344 86 332 84C316 82 316 105 304 107C289 112 298 130 283 139C272 146 279 163 264 172C251 180 254 193 238 199Z" fill="#d5fff8"/>
   <path d="M469 77C494 81 515 106 505 131C498 153 476 160 459 148C448 143 442 131 447 122C453 113 462 119 460 126C458 137 476 142 480 130C474 120 491 119 488 109C476 103 485 93 469 77Z" fill="#bcfff4"/>
   <path d="M266 159C278 147 280 154 275 166C271 181 256 185 266 159ZM300 118C309 105 319 109 313 123C307 138 297 138 300 118ZM326 87C338 77 345 84 338 95C332 106 322 101 326 87ZM356 69C365 61 374 66 366 78C359 89 350 81 356 69Z" fill="#32e5e3"/>
   <path d="M104 295C140 298 167 277 186 280C196 281 197 272 207 272C205 285 219 280 220 289C185 300 143 304 104 295ZM409 277C422 269 427 287 439 281C448 277 451 292 468 289L509 300C470 301 435 295 409 277Z" fill="#98fff0"/>
  </g>
  <g fill="#bffff4">
   <g class="height-wave-spray"><path d="M395 25C384 9 390 3 398 15C402 23 400 28 395 25Z"/><ellipse cx="435" cy="31" rx="4" ry="7" transform="rotate(-38 435 31)"/><circle cx="376" cy="18" r="3"/></g>
   <g class="height-wave-spray second"><path d="M511 81C516 65 527 65 522 75C519 82 513 85 511 81Z"/><ellipse cx="526" cy="103" rx="3" ry="6" transform="rotate(30 526 103)"/><circle cx="534" cy="64" r="3"/></g>
   <g class="height-wave-spray third"><path d="M292 82C281 68 286 61 293 70C298 79 297 85 292 82Z"/><ellipse cx="317" cy="51" rx="3" ry="6" transform="rotate(-30 317 51)"/><circle cx="272" cy="103" r="3"/></g>
  </g>
 </g>
</svg></div></div>`;
