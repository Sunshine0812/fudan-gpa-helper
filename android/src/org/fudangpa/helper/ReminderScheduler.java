package org.fudangpa.helper;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import org.json.*;
import java.util.*;

public final class ReminderScheduler {
    public static final String CHANNEL_ID="fudan_gpa_reminders";
    public static final String ACTION_NOTIFY="org.fudangpa.helper.ACTION_REMINDER";
    private static final String PREF="fudan_gpa_local";
    private static final String KEY_ITEMS="reminder_items";
    private static final String KEY_ENABLED="reminder_enabled";
    private static final String KEY_IDS="reminder_ids";
    private static final int MAX_ALARMS=64;

    private ReminderScheduler(){}

    public static void ensureChannel(Context ctx){
        NotificationManager nm=(NotificationManager)ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if(nm==null)return;
        if(nm.getNotificationChannel(CHANNEL_ID)!=null)return;
        NotificationChannel ch=new NotificationChannel(CHANNEL_ID,"上课与考试提醒",NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("在上课与考试开始前按设定时间发送本地提醒");
        ch.enableVibration(true);
        nm.createNotificationChannel(ch);
    }

    public static boolean hasNotificationPermission(Context ctx){
        NotificationManager nm=(NotificationManager)ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if(nm!=null&&!nm.areNotificationsEnabled())return false;
        if(Build.VERSION.SDK_INT>=33){
            return ctx.checkSelfPermission("android.permission.POST_NOTIFICATIONS")==PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    public static boolean canExactAlarm(Context ctx){
        if(Build.VERSION.SDK_INT<31)return true;
        AlarmManager am=(AlarmManager)ctx.getSystemService(Context.ALARM_SERVICE);
        return am!=null&&am.canScheduleExactAlarms();
    }

    private static PendingIntent alarmIntent(Context ctx,int reqId,String title,String body){
        Intent i=new Intent(ctx,ReminderReceiver.class);
        i.setAction(ACTION_NOTIFY);
        i.putExtra("id",reqId);
        if(title!=null)i.putExtra("title",title);
        if(body!=null)i.putExtra("body",body);
        int flags=PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(ctx,reqId,i,flags);
    }

    public static void cancelScheduledOnly(Context ctx){
        SharedPreferences sp=ctx.getSharedPreferences(PREF,Context.MODE_PRIVATE);
        AlarmManager am=(AlarmManager)ctx.getSystemService(Context.ALARM_SERVICE);
        String rawIds=sp.getString(KEY_IDS,"");
        if(am!=null&&!rawIds.isEmpty()){
            for(String part:rawIds.split(",")){
                try{
                    int reqId=Integer.parseInt(part.trim());
                    PendingIntent pi=PendingIntent.getBroadcast(ctx,reqId,new Intent(ctx,ReminderReceiver.class).setAction(ACTION_NOTIFY),PendingIntent.FLAG_NO_CREATE|PendingIntent.FLAG_IMMUTABLE);
                    if(pi!=null){am.cancel(pi);pi.cancel();}
                }catch(Exception ignored){}
            }
        }
        sp.edit().remove(KEY_IDS).apply();
    }

    public static void cancelAll(Context ctx){
        cancelScheduledOnly(ctx);
        ctx.getSharedPreferences(PREF,Context.MODE_PRIVATE).edit()
            .remove(KEY_ITEMS).remove(KEY_ENABLED).remove(KEY_IDS).apply();
        NotificationManager nm=(NotificationManager)ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if(nm!=null)nm.cancelAll();
    }

    public static int syncAndSchedule(Context ctx,boolean enabled,String itemsJson){
        ensureChannel(ctx);
        cancelScheduledOnly(ctx);
        SharedPreferences sp=ctx.getSharedPreferences(PREF,Context.MODE_PRIVATE);
        String safeJson=itemsJson==null?"[]":itemsJson;
        if(safeJson.length()>200000)safeJson="[]";
        sp.edit().putBoolean(KEY_ENABLED,enabled).putString(KEY_ITEMS,safeJson).apply();
        if(!enabled)return 0;

        AlarmManager am=(AlarmManager)ctx.getSystemService(Context.ALARM_SERVICE);
        if(am==null)return 0;
        long now=System.currentTimeMillis();
        boolean exact=canExactAlarm(ctx);
        StringBuilder ids=new StringBuilder();
        int scheduled=0;
        try{
            JSONArray arr=new JSONArray(safeJson);
            for(int i=0;i<arr.length()&&scheduled<MAX_ALARMS;i++){
                JSONObject o=arr.optJSONObject(i);
                if(o==null)continue;
                long triggerAt=o.optLong("triggerAt",0);
                if(triggerAt<=now+1000L)continue;
                String title=o.optString("title","").trim();
                String body=o.optString("body","").trim();
                if(title.isEmpty())continue;
                int reqId=10000+scheduled;
                PendingIntent pi=alarmIntent(ctx,reqId,title,body);
                try{
                    if(exact){
                        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,triggerAt,pi);
                    }else{
                        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,triggerAt,pi);
                    }
                }catch(SecurityException se){
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,triggerAt,pi);
                }
                if(ids.length()>0)ids.append(',');
                ids.append(reqId);
                scheduled++;
            }
        }catch(Exception ignored){}
        sp.edit().putString(KEY_IDS,ids.toString()).apply();
        return scheduled;
    }

    public static void rescheduleAll(Context ctx){
        SharedPreferences sp=ctx.getSharedPreferences(PREF,Context.MODE_PRIVATE);
        boolean enabled=sp.getBoolean(KEY_ENABLED,false);
        String items=sp.getString(KEY_ITEMS,"[]");
        if(enabled)syncAndSchedule(ctx,true,items);
    }

    public static boolean showNotification(Context ctx,int id,String title,String body){
        ensureChannel(ctx);
        if(!hasNotificationPermission(ctx))return false;
        NotificationManager nm=(NotificationManager)ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if(nm==null)return false;
        Intent open=new Intent(ctx,MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent=PendingIntent.getActivity(ctx,0,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        int icon=ctx.getResources().getIdentifier("app_icon","drawable",ctx.getPackageName());
        if(icon==0)icon=ctx.getApplicationInfo().icon;
        if(icon==0)icon=android.R.drawable.ic_dialog_info;
        Notification.Builder b=new Notification.Builder(ctx,CHANNEL_ID)
            .setSmallIcon(icon)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setContentIntent(contentIntent);
        nm.notify(id,b.build());
        return true;
    }
}
