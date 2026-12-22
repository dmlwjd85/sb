const paths={
 lock:'M7 10V7a5 5 0 0110 0v3M6 10h12a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2v-7a2 2 0 012-2Zm6 4v3',
 pin:'M14 3l7 7-3 1-4 4-1 5-9-9 5-1 4-4zM8.5 15.5 3 21',
 upload:'M12 16V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
 download:'M12 3v13m-5-5 5 5 5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3',
 open:'M3 17V6q0-2 2-2h5l2 3h7q2 0 2 2M3 19l3-8h16l-3 9H4z',
 save:'M3 5q0-2 2-2h11l5 5v11q0 2-2 2H5q-2 0-2-2zM8 3v6h8V3M7 21v-8h10v8',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',x:'M6 6l12 12M6 18 18 6',
 right:'M4 12h16m-7-7 7 7-7 7',next:'M9 5l7 7-7 7',back:'M15 5l-7 7 7 7',
 search:'M17 17l4 4M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 1 0 0 15',
 play:'M6 4l13 8-13 8Z',copy:'M8 8h12v13H8zM4 16V3h12v2',check:'M4 12l5 5L20 6',
 edit:'M4 16L17 3l4 4L8 20l-5 1ZM14 6l4 4',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 12l3 3 5-6',
 user:'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 1 0 0 9M4 21v-1a8 6 0 0 1 16 0v1',
 users:'M9 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8M2 21v-1a7 5 0 0 1 14 0v1M16 4q6 4 0 8m2 4q4 1 4 5',
 settings:'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 chart:'M4 20v-6m8 6V4m8 16V9',class:'M4 21V7l8-5 8 5v14M2 21h20M9 21v-6h6v6M8 10h1m6 0h1',
 spark:'M10 4q1.6 9 9 9-7.4 0-9 9-1.6-9-9-9 7.4 0 9-9ZM19 2v6m-3-3h6',
 undo:'M3 10h11a7 7 0 0 1 7 7v2M9 4l-6 6 6 6',redo:'M21 10H10a7 7 0 0 0-7 7v2m12-15 6 6-6 6',
 print:'M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6z',
 trash:'M3 6h18M9 6V3h6v3M6 7l1 14h10l1-14m-8 3v7m4-7v7',
 grid:'M3 3h18v18H3ZM3 9h18M3 15h18M10 3v18',file:'M6 2h8l5 5v15H5V2zM14 2v6h5m-11 4h8m-8 4h8'
}
export const icon=k=>k?'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>':''
