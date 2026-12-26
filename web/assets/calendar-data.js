(function(root){
'use strict';
// Verified public Fudan calendars; no network required to use these snapshots.
const records=[
 {name:'2025-2026 学年 第一学期',firstMonday:'2025-09-08',start:'2025-08-31',end:'2026-01-10',source:'https://jwc.fudan.edu.cn/0c/b2/c25256a724146/page.htm'},
 {name:'2025-2026 学年 第二学期',firstMonday:'2026-03-02',start:'2026-02-22',end:'2026-07-04',source:'https://jwc.fudan.edu.cn/0c/b2/c25256a724146/page.htm'},
 {name:'2026-2027 学年 第一学期',firstMonday:'2026-09-07',start:'2026-08-30',end:'2027-01-09',source:'https://xxgk.fudan.edu.cn/f3/b0/c5229a783280/page.htm'},
 {name:'2026-2027 学年 第二学期',firstMonday:'2027-02-22',start:'2027-02-14',end:'2027-06-26',source:'https://xxgk.fudan.edu.cn/f3/b0/c5229a783280/page.htm'}
];
const periods=[['08:00','08:45'],['08:55','09:40'],['09:55','10:40'],['10:50','11:35'],['11:45','12:30'],['13:30','14:15'],['14:25','15:10'],['15:25','16:10'],['16:20','17:05'],['17:15','18:00'],['18:30','19:15'],['19:25','20:10'],['20:20','21:05'],['21:15','22:00']];
const canonical=s=>String(s??'').replace(/[—–－]/g,'-').replace(/\s/g,'').replace('学年度','学年');
function find(s){
 if(!s)return null;
 const str=canonical(s),m=str.match(/(20\d{2})[-/](20\d{2})(?:学年)?(?:第)?([12一二])(?:学期)?/);if(!m)return null;
 return records.find(x=>x.name.startsWith(m[1]+'-'+m[2])&&(m[3]==='1'||m[3]==='一'?x.name.includes('第一'):x.name.includes('第二')))||null;
}
function forDate(date){return records.find(x=>date>=x.start&&date<=x.end)||null;}
function times(start,end){const a=periods[start-1],b=periods[end-1];return a&&b?a[0]+'–'+b[1]:'';}
root.FudanCalendar={records,find,forDate,periods,times,periodSource:'https://life.fudan.edu.cn/0c/54/c28139a789588/page.htm'};
if(typeof module!=='undefined'&&module.exports)module.exports=root.FudanCalendar;
})(globalThis);
