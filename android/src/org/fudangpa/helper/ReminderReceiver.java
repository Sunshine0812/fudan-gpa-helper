package org.fudangpa.helper;

import android.content.*;

public final class ReminderReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context,Intent intent){
        if(intent==null)return;
        String action=intent.getAction();
        if(ReminderScheduler.ACTION_NOTIFY.equals(action)){
            int id=intent.getIntExtra("id",9001);
            String title=intent.getStringExtra("title");
            String body=intent.getStringExtra("body");
            if(title!=null&&!title.isEmpty()){
                ReminderScheduler.showNotification(context,id,title,body==null?"":body);
            }
        }else if(Intent.ACTION_BOOT_COMPLETED.equals(action)
            ||Intent.ACTION_TIME_CHANGED.equals(action)
            ||Intent.ACTION_TIMEZONE_CHANGED.equals(action)){
            ReminderScheduler.rescheduleAll(context);
        }
    }
}
