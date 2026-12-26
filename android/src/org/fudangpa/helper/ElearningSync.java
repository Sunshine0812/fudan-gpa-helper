package org.fudangpa.helper;

import android.app.job.*;
import android.content.*;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.regex.*;

public final class ElearningSync {
    public static final String BASE="https://elearning.fudan.edu.cn";
    public static final String SETTINGS_URL="https://elearning.fudan.edu.cn/profile/settings";
    public static final String DASH_URL="https://elearning.fudan.edu.cn/dash";
    public static final int JOB_ID=7001;
    private static final String PREF="fudan_gpa_local";
    private static final String KEY_TOKEN="elearning_token";
    private static final String KEY_AUTO="elearning_auto";
    private static final String KEY_INTERVAL="elearning_interval_hours";
    private static final String KEY_LAST_SYNC="elearning_last_sync";
    private static final String KEY_LAST_MSG="elearning_last_msg";
    private static final Pattern TERM_PAT=Pattern.compile("(20\\d{2})\\s*[-—–－/]\\s*(20\\d{2}).*?(?:第\\s*)?([12一二])(?:\\s*学期)?");
    private static final DateTimeFormatter FMT_DATE=DateTimeFormatter.ofPattern("yyyy-MM-dd");
    private static final DateTimeFormatter FMT_TIME=DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter FMT_SHORT=DateTimeFormatter.ofPattern("MM-dd HH:mm");

    private ElearningSync(){}

    public static boolean hasToken(Context ctx){
        return !ctx.getSharedPreferences(PREF,Context.MODE_PRIVATE).getString(KEY_TOKEN,"").trim().isEmpty();
    }

    public static void saveToken(Context ctx,String token){
        String clean=token==null?"":token.trim();
        SharedPreferences sp=ctx.getSharedPreferences(PREF,Context.MODE_PRIVATE);
        if(clean.isEmpty()){
            clearAll(ctx);
            return;
        }
        sp.edit().putString(KEY_TOKEN,clean).putBoolean(KEY_AUTO,true).apply();
        scheduleJob(ctx);
    }

    public static void setAutoConfig(Context ctx,boolean auto,int hours){
        int valid=(hours==0||hours==2||hours==4||hours==6)?hours:2;
        ctx.getSharedPreferences(PREF,Context.MODE_PRIVATE).edit()
            .putBoolean(KEY_AUTO,auto).putInt(KEY_INTERVAL,valid).apply();
        scheduleJob(ctx);
    }

    public static void clearAll(Context ctx){
        JobScheduler js=(JobScheduler)ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if(js!=null)js.cancel(JOB_ID);
        ctx.getSharedPreferences(PREF,Context.MODE_PRIVATE).edit()
            .remove(KEY_TOKEN).remove(KEY_AUTO).remove(KEY_INTERVAL)
            .remove(KEY_LAST_SYNC).remove(KEY_LAST_MSG).apply();
    }

    public static void scheduleJob(Context ctx){
        JobScheduler js=(JobScheduler)ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if(js==null)return;
        SharedPreferences sp=ctx.getSharedPreferences(PREF,Context.MODE_PRIVATE);
        boolean auto=sp.getBoolean(KEY_AUTO,false);
        int hours=sp.getInt(KEY_INTERVAL,2);
        if(!hasToken(ctx)||!auto||hours<=0){
            js.cancel(JOB_ID);
            return;
        }
        long periodMs=Math.max(2,hours)*3600L*1000L;
        JobInfo job=new JobInfo.Builder(JOB_ID,new ComponentName(ctx,ElearningSyncJobService.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPeriodic(periodMs)
            .setPersisted(true)
            .build();
        try{js.schedule(job);}catch(Exception ignored){}
    }

    public static boolean shouldAutoRefreshOnResume(Context ctx){
        SharedPreferences sp=ctx.getSharedPreferences(PREF,Context.MODE_PRIVATE);
        if(!hasToken(ctx)||!sp.getBoolean(KEY_AUTO,false))return false;
        long last=sp.getLong(KEY_LAST_SYNC,0L);
        return System.currentTimeMillis()-last>15L*60L*1000L;
    }

    public static String getStatusJson(Context ctx){
        SharedPreferences sp=ctx.getSharedPreferences(PREF,Context.MODE_PRIVATE);
        try{
            JSONObject o=new JSONObject();
            o.put("configured",hasToken(ctx));
            o.put("auto",sp.getBoolean(KEY_AUTO,false));
            o.put("intervalHours",sp.getInt(KEY_INTERVAL,2));
            o.put("lastSync",sp.getLong(KEY_LAST_SYNC,0L));
            o.put("lastMsg",sp.getString(KEY_LAST_MSG,""));
            return o.toString();
        }catch(Exception e){return "{\"configured\":false}";}
    }

    private static String apiGet(String path,String token)throws IOException{
        if(!path.startsWith("/api/v1/"))throw new IOException("非法路径");
        URL url=new URL(BASE+path);
        if(!"https".equalsIgnoreCase(url.getProtocol())||!"elearning.fudan.edu.cn".equalsIgnoreCase(url.getHost())){
            throw new IOException("仅允许访问复旦 eLearning 官方接口");
        }
        HttpURLConnection conn=(HttpURLConnection)url.openConnection();
        conn.setRequestMethod("GET");
        conn.setConnectTimeout(12000);
        conn.setReadTimeout(15000);
        conn.setRequestProperty("Authorization","Bearer "+token);
        conn.setRequestProperty("Accept","application/json");
        int code=conn.getResponseCode();
        if(code==401||code==403)throw new IOException("AUTH_EXPIRED");
        if(code<200||code>=300)throw new IOException("HTTP "+code);
        try(InputStream in=conn.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];int n;
            while((n=in.read(buf))!=-1)out.write(buf,0,n);
            return out.toString("UTF-8");
        }finally{conn.disconnect();}
    }

    private static ZonedDateTime parseIsoLocal(String iso){
        if(iso==null||iso.trim().isEmpty()||"null".equalsIgnoreCase(iso.trim()))return null;
        try{
            return Instant.parse(iso.trim()).atZone(ZoneId.systemDefault());
        }catch(Exception e){
            try{return OffsetDateTime.parse(iso.trim()).atZoneSameInstant(ZoneId.systemDefault());}
            catch(Exception ignored){return null;}
        }
    }

    private static String canonicalTerm(String raw){
        if(raw==null)return "";
        Matcher m=TERM_PAT.matcher(raw);
        if(m.find()){
            String sem=("1".equals(m.group(3))||"一".equals(m.group(3)))?"第一":"第二";
            return m.group(1)+"-"+m.group(2)+" 学年 "+sem+"学期";
        }
        return "";
    }

    private static String shortCourseName(String courseName,String courseCode){
        String s=courseName==null?"":courseName.trim();
        if(courseCode!=null&&!courseCode.trim().isEmpty()&&s.startsWith(courseCode.trim())){
            s=s.substring(courseCode.trim().length()).trim();
        }
        s=s.replaceFirst("^[A-Za-z]{2,8}\\d{3,6}(?:\\.\\d+)?\\s*","");
        return s.isEmpty()?(courseName==null?"课程":courseName.trim()):s;
    }

    public static JSONObject syncNow(Context ctx,boolean notifyNew){
        JSONObject res=new JSONObject();
        SharedPreferences sp=ctx.getSharedPreferences(PREF,Context.MODE_PRIVATE);
        String token=sp.getString(KEY_TOKEN,"").trim();
        if(token.isEmpty()){
            try{res.put("ok",false);res.put("error","未配置 eLearning 访问许可证");}catch(Exception ignored){}
            return res;
        }
        try{
            JSONArray courses=new JSONArray(apiGet("/api/v1/courses?enrollment_state=active&include[]=term&per_page=100",token));
            List<JSONObject> fetched=new ArrayList<>();
            int courseCount=0;
            for(int i=0;i<courses.length()&&courseCount<40;i++){
                JSONObject c=courses.optJSONObject(i);
                if(c==null||!c.has("id")||c.optBoolean("access_restricted_by_date",false))continue;
                long cid=c.optLong("id",0);
                if(cid<=0)continue;
                String cname=c.optString("name","").trim();
                String ccode=c.optString("course_code","").trim();
                JSONObject termObj=c.optJSONObject("term");
                String termName=canonicalTerm(termObj!=null?termObj.optString("name",""):"");
                if(cname.isEmpty())continue;
                courseCount++;
                JSONArray assigns;
                try{
                    assigns=new JSONArray(apiGet("/api/v1/courses/"+cid+"/assignments?per_page=100&include[]=submission",token));
                }catch(Exception ignored){continue;}
                String shortName=shortCourseName(cname,ccode);
                for(int j=0;j<assigns.length();j++){
                    JSONObject a=assigns.optJSONObject(j);
                    if(a==null||!a.optBoolean("published",true))continue;
                    long aid=a.optLong("id",0);
                    String aname=a.optString("name","").trim();
                    if(aid<=0||aname.isEmpty())continue;
                    String dueRaw=a.isNull("due_at")?"":a.optString("due_at","");
                    String lockRaw=a.isNull("lock_at")?"":a.optString("lock_at","");
                    ZonedDateTime dueDt=parseIsoLocal(dueRaw);
                    boolean fromLock=false;
                    if(dueDt==null){dueDt=parseIsoLocal(lockRaw);fromLock=dueDt!=null;}
                    if(dueDt==null)continue;

                    JSONObject sub=a.optJSONObject("submission");
                    String wf=sub!=null?sub.optString("workflow_state",""):"";
                    boolean submitted="submitted".equals(wf)||"graded".equals(wf)||"pending_review".equals(wf)
                        ||(sub!=null&&!sub.isNull("submitted_at")&&!sub.optString("submitted_at","").isEmpty());
                    String type=submitted?(fromLock?"作业已交(可访问截止)":"作业已交"):(fromLock?"eLearning 作业(可访问截止)":"eLearning 作业");

                    JSONObject item=new JSONObject();
                    item.put("name",(shortName+" · "+aname).substring(0,Math.min(120,(shortName+" · "+aname).length())));
                    item.put("code",ccode.substring(0,Math.min(60,ccode.length())));
                    item.put("date",dueDt.format(FMT_DATE));
                    item.put("start",dueDt.format(FMT_TIME));
                    item.put("end","");
                    item.put("endDate",dueDt.format(FMT_DATE));
                    item.put("kind","deadline");
                    item.put("type",type);
                    item.put("teacher","");
                    item.put("campus","");
                    item.put("room",submitted?"已提交":"未提交");
                    item.put("raw","");
                    item.put("source","elearning");
                    item.put("assignmentId",cid+":"+aid);
                    item.put("submitted",submitted);
                    item.put("_termName",termName);
                    item.put("_epoch",dueDt.toInstant().toEpochMilli());
                    item.put("_shortDue",dueDt.format(FMT_SHORT));
                    fetched.add(item);
                }
            }

            // Merge into persisted local state
            String stateRaw=sp.getString("state","");
            if(stateRaw.isEmpty()){
                String msg="已读取 "+fetched.size()+" 项作业，请先打开应用初始化本地数据";
                sp.edit().putLong(KEY_LAST_SYNC,System.currentTimeMillis()).putString(KEY_LAST_MSG,msg).apply();
                res.put("ok",true);res.put("total",fetched.size());res.put("added",0);res.put("msg",msg);
                return res;
            }
            JSONObject state=new JSONObject(stateRaw);
            JSONArray terms=state.optJSONArray("terms");
            if(terms==null||terms.length()==0){
                res.put("ok",false);res.put("error","本地学期数据为空");return res;
            }
            String activeId=state.optString("active","");
            JSONObject activeTerm=terms.getJSONObject(0);
            for(int i=0;i<terms.length();i++){
                if(activeId.equals(terms.getJSONObject(i).optString("id",""))){activeTerm=terms.getJSONObject(i);break;}
            }

            long now=System.currentTimeMillis();
            int addedNewPending=0,updated=0;
            String firstNewTitle="",firstNewDue="";
            for(JSONObject item:fetched){
                String targetTermName=item.optString("_termName","");
                long epoch=item.optLong("_epoch",0L);
                String shortDue=item.optString("_shortDue","");
                item.remove("_termName");item.remove("_epoch");item.remove("_shortDue");

                JSONObject destTerm=activeTerm;
                if(!targetTermName.isEmpty()){
                    for(int i=0;i<terms.length();i++){
                        JSONObject t=terms.getJSONObject(i);
                        if(targetTermName.equals(t.optString("name",""))){destTerm=t;break;}
                    }
                }
                JSONObject sched=destTerm.optJSONObject("schedule");
                if(sched==null){sched=new JSONObject();destTerm.put("schedule",sched);}
                JSONArray exams=sched.optJSONArray("exams");
                if(exams==null){exams=new JSONArray();sched.put("exams",exams);}

                String aid=item.optString("assignmentId","");
                int found=-1;
                for(int k=0;k<exams.length();k++){
                    JSONObject ex=exams.optJSONObject(k);
                    if(ex!=null&&aid.equals(ex.optString("assignmentId",""))){found=k;break;}
                }
                if(found>=0){
                    exams.put(found,item);updated++;
                }else{
                    exams.put(item);
                    if(!item.optBoolean("submitted",false)&&epoch>now){
                        addedNewPending++;
                        if(firstNewTitle.isEmpty()){firstNewTitle=item.optString("name","");firstNewDue=shortDue;}
                    }
                }
            }
            sp.edit().putString("state",state.toString()).apply();

            // Also append/update upcoming unsubmitted homework reminders in background so alarms fire even before app is reopened
            JSONObject remCfg=state.optJSONObject("reminders");
            if(remCfg!=null&&remCfg.optBoolean("enabled",false)&&remCfg.optBoolean("exam",true)){
                int lead=remCfg.optInt("leadMinutes",30);
                if(lead<=0||lead>120)lead=30;
                String leadText=lead==60?"1 小时":lead==120?"2 小时":lead+" 分钟";
                long leadMs=lead*60000L, horizon=now+14L*86400000L;
                try{
                    JSONArray existing=new JSONArray(sp.getString("reminder_items","[]"));
                    LinkedHashMap<String,JSONObject> map=new LinkedHashMap<>();
                    for(int i=0;i<existing.length();i++){
                        JSONObject o=existing.optJSONObject(i);
                        if(o!=null&&o.optLong("triggerAt",0)>now&&!o.optString("id","").startsWith("el|")){
                            map.put(o.optString("id",""+i),o);
                        }
                    }
                    for(int t=0;t<terms.length();t++){
                        JSONObject sc=terms.getJSONObject(t).optJSONObject("schedule");
                        JSONArray exs=sc!=null?sc.optJSONArray("exams"):null;
                        if(exs==null)continue;
                        for(int k=0;k<exs.length();k++){
                            JSONObject ex=exs.optJSONObject(k);
                            if(ex==null||!"elearning".equals(ex.optString("source",""))||ex.optBoolean("submitted",false))continue;
                            String ds=ex.optString("date",""), ts=ex.optString("start","");
                            if(ds.length()!=10||ts.length()!=5)continue;
                            try{
                                LocalDateTime ldt=LocalDateTime.parse(ds+"T"+ts+":00");
                                long evMs=ldt.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
                                long trig=evMs-leadMs;
                                if(trig>now&&evMs<=horizon){
                                    JSONObject r=new JSONObject();
                                    String rid="el|"+ex.optString("assignmentId","");
                                    r.put("id",rid);r.put("kind","deadline");
                                    r.put("title",leadText+"后截止："+ex.optString("name","作业"));
                                    r.put("body",ts+" · "+ex.optString("type","eLearning 作业"));
                                    r.put("triggerAt",trig);r.put("eventAt",evMs);
                                    map.put(rid,r);
                                }
                            }catch(Exception ignored){}
                        }
                    }
                    List<JSONObject> merged=new ArrayList<>(map.values());
                    merged.sort(Comparator.comparingLong(o->o.optLong("triggerAt",0L)));
                    JSONArray outRem=new JSONArray();
                    for(int i=0;i<Math.min(64,merged.size());i++)outRem.put(merged.get(i));
                    ReminderScheduler.syncAndSchedule(ctx,true,outRem.toString());
                }catch(Exception ignored){}
            }

            String msg="同步 "+courseCount+" 门课，共 "+fetched.size()+" 项作业"+(addedNewPending>0?"（新增 "+addedNewPending+" 项待交）":"");
            sp.edit().putLong(KEY_LAST_SYNC,now).putString(KEY_LAST_MSG,msg).apply();

            if(notifyNew&&addedNewPending>0){
                String body=firstNewTitle+"（截止 "+firstNewDue+"）"+(addedNewPending>1?" 等 "+addedNewPending+" 项":"");
                ReminderScheduler.showNotification(ctx,9901,"发现 "+addedNewPending+" 项新作业",body);
            }
            res.put("ok",true);res.put("courses",courseCount);res.put("total",fetched.size());
            res.put("added",addedNewPending);res.put("updated",updated);res.put("msg",msg);
            return res;
        }catch(Exception e){
            String err="AUTH_EXPIRED".equals(e.getMessage())?"访问许可证无效或已过期，请在 eLearning 重新生成":"同步失败："+e.getMessage();
            sp.edit().putString(KEY_LAST_MSG,err).apply();
            try{res.put("ok",false);res.put("error",err);}catch(Exception ignored){}
            return res;
        }
    }
}
