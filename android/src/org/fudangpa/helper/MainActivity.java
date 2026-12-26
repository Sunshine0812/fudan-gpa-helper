package org.fudangpa.helper;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends Activity {
    private static final String ENTRY="https://ehall.fudan.edu.cn/jxmh/";
    private static final String COURSE="https://fdjwgl.fudan.edu.cn/student/for-std/course-table";
    private static final String EXAM_PREFIX="https://fdjwgl.fudan.edu.cn/student/for-std/exam-arrange/info/";
    private static final String PROGRAM_PREFIX="https://fdjwgl.fudan.edu.cn/student/for-std/program-completion-preview/new-info/";
    private static final String GRADE_PREFIX="https://fdjwgl.fudan.edu.cn/student/for-std/grade/sheet/semester-index/";
    private static final Pattern STUDENT_ID_URL=Pattern.compile("/student/for-std/(?:course-table|exam-arrange|program-completion-preview|grade/sheet)/(?:info|new-info|semester-index)/(\\d+)(?:/|$|\\?)");
    private static final String ASSET="file:///android_asset/dashboard.html";
    private static final String PREF="fudan_gpa_local";
    private static final int OPEN_JSON=501, EXPORT_JSON=502, REQ_NOTIFY=503;
    private WebView local, portal;
    private LinearLayout root, portalBar;
    private FrameLayout container;
    private TextView portalTitle, address, modeButton, importButton, chipHome, chipCourse, chipExam, chipProgram, chipGrade, chipElearning;
    private ProgressBar progressBar;
    private boolean isPortal=false, reading=false, desktopMode=true, elearningSyncing=false;
    private String originalUA="", sessionStudentId=null;
    private ValueCallback<Uri[]> chooser;
    private String pendingExport;
    private final int blue=Color.rgb(20,56,95);
    private final int blueMuted=Color.rgb(143,165,184);
    private final int chipBg=Color.WHITE;
    private final int chipBorder=Color.rgb(211,223,234);
    private final int chipActiveBg=Color.rgb(225,238,249);
    private int dp(float n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private void toast(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
    private GradientDrawable pill(int fill,int stroke,int radiusDp){
        GradientDrawable d=new GradientDrawable();
        d.setColor(fill);
        if(stroke!=0)d.setStroke(dp(1),stroke);
        d.setCornerRadius(dp(radiusDp));
        return d;
    }
    private TextView topAction(String text,Runnable action){
        TextView t=new TextView(this);
        t.setText(text);t.setTextSize(12);t.setTextColor(Color.WHITE);t.setSingleLine(true);
        t.setGravity(Gravity.CENTER);t.setPadding(dp(10),dp(6),dp(10),dp(6));
        t.setBackground(pill(Color.argb(42,255,255,255),0,14));
        t.setOnClickListener(v->action.run());
        return t;
    }
    private TextView navChip(String text,Runnable action){
        TextView t=new TextView(this);
        t.setText(text);t.setTextSize(12);t.setTextColor(blue);t.setSingleLine(true);
        t.setGravity(Gravity.CENTER);t.setPadding(dp(11),0,dp(11),0);
        t.setMinHeight(dp(32));t.setBackground(pill(chipBg,chipBorder,16));
        t.setOnClickListener(v->action.run());
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-2,dp(32));
        lp.setMarginEnd(dp(6));t.setLayoutParams(lp);
        return t;
    }
    private void styleChip(TextView chip,boolean active){
        if(chip==null)return;
        chip.setBackground(pill(active?chipActiveBg:chipBg,active?blue:chipBorder,16));
        chip.setTypeface(null,active?Typeface.BOLD:Typeface.NORMAL);
    }
    private void setImportEnabled(boolean enabled){
        if(importButton==null)return;
        importButton.setEnabled(enabled);
        importButton.setBackground(pill(enabled?blue:blueMuted,0,16));
        importButton.setAlpha(enabled?1.0f:0.85f);
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        ReminderScheduler.ensureChannel(this);
        getWindow().setStatusBarColor(blue);getWindow().setNavigationBarColor(blue);
        root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(Color.rgb(10,29,54));
        if(Build.VERSION.SDK_INT>=30)root.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            v.setPadding(bars.left,bars.top,bars.right,bars.bottom);return insets;
        });

        portalBar=new LinearLayout(this);portalBar.setOrientation(LinearLayout.VERTICAL);portalBar.setBackgroundColor(Color.WHITE);

        // Row 1: Deep-blue top navigation bar (Back | Title+Host | Desktop/Mobile | More)
        LinearLayout topBar=new LinearLayout(this);topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);topBar.setBackgroundColor(blue);
        topBar.setPadding(dp(8),dp(6),dp(8),dp(6));
        TextView backBtn=topAction("‹ 返回",this::showLocal);
        topBar.addView(backBtn,new LinearLayout.LayoutParams(-2,dp(32)));

        LinearLayout titleBox=new LinearLayout(this);titleBox.setOrientation(LinearLayout.VERTICAL);
        titleBox.setPadding(dp(8),0,dp(8),0);
        portalTitle=new TextView(this);portalTitle.setText("复旦官方教务");portalTitle.setTextSize(14);
        portalTitle.setTextColor(Color.WHITE);portalTitle.setTypeface(null,Typeface.BOLD);
        portalTitle.setSingleLine(true);portalTitle.setEllipsize(TextUtils.TruncateAt.END);
        address=new TextView(this);address.setTextSize(10);address.setTextColor(Color.rgb(199,220,240));
        address.setSingleLine(true);address.setEllipsize(TextUtils.TruncateAt.END);
        address.setText("仅允许 HTTPS 复旦官方域名");
        titleBox.addView(portalTitle);titleBox.addView(address);
        topBar.addView(titleBox,new LinearLayout.LayoutParams(0,-2,1));

        modeButton=topAction("桌面版",this::toggleMode);
        LinearLayout.LayoutParams modeLp=new LinearLayout.LayoutParams(-2,dp(32));modeLp.setMarginEnd(dp(6));
        topBar.addView(modeButton,modeLp);

        TextView moreBtn=topAction("⋯",this::showMoreMenu);
        topBar.addView(moreBtn,new LinearLayout.LayoutParams(dp(34),dp(32)));
        portalBar.addView(topBar,new LinearLayout.LayoutParams(-1,-2));

        // Row 2: Scrollable quick-nav chips + pinned primary CTA ("读取当前页")
        LinearLayout actionRow=new LinearLayout(this);actionRow.setOrientation(LinearLayout.HORIZONTAL);
        actionRow.setGravity(Gravity.CENTER_VERTICAL);actionRow.setBackgroundColor(Color.rgb(244,247,250));
        actionRow.setPadding(dp(8),dp(7),dp(8),dp(7));

        HorizontalScrollView chipScroll=new HorizontalScrollView(this);
        chipScroll.setHorizontalScrollBarEnabled(false);chipScroll.setOverScrollMode(View.OVER_SCROLL_NEVER);
        LinearLayout chipRow=new LinearLayout(this);chipRow.setOrientation(LinearLayout.HORIZONTAL);chipRow.setGravity(Gravity.CENTER_VERTICAL);
        chipHome=navChip("门户",()->loadPortalUrl(ENTRY));
        chipCourse=navChip("课表",()->loadPortalUrl(COURSE));
        chipExam=navChip("考试",this::openExamPage);
        chipProgram=navChip("方案",this::openProgramPage);
        chipGrade=navChip("成绩",this::openGradePage);
        chipElearning=navChip("eLearning",()->loadPortalUrl(ElearningSync.DASH_URL));
        chipRow.addView(chipHome);chipRow.addView(chipCourse);chipRow.addView(chipExam);chipRow.addView(chipProgram);chipRow.addView(chipGrade);chipRow.addView(chipElearning);
        chipScroll.addView(chipRow);
        actionRow.addView(chipScroll,new LinearLayout.LayoutParams(0,-2,1));

        importButton=new TextView(this);importButton.setText("读取当前页");importButton.setTextSize(12);
        importButton.setTextColor(Color.WHITE);importButton.setTypeface(null,Typeface.BOLD);
        importButton.setSingleLine(true);importButton.setGravity(Gravity.CENTER);
        importButton.setPadding(dp(12),0,dp(12),0);
        importButton.setOnClickListener(v->capture());
        setImportEnabled(false);
        LinearLayout.LayoutParams importLp=new LinearLayout.LayoutParams(-2,dp(32));importLp.setMarginStart(dp(8));
        actionRow.addView(importButton,importLp);
        portalBar.addView(actionRow,new LinearLayout.LayoutParams(-1,-2));

        // Thin loading bar + divider
        progressBar=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);progressBar.setVisibility(View.GONE);
        portalBar.addView(progressBar,new LinearLayout.LayoutParams(-1,dp(2)));
        View divider=new View(this);divider.setBackgroundColor(Color.rgb(220,229,238));
        portalBar.addView(divider,new LinearLayout.LayoutParams(-1,dp(1)));

        root.addView(portalBar);
        container=new FrameLayout(this);
        local=new WebView(this);
        container.addView(local,new FrameLayout.LayoutParams(-1,-1));root.addView(container,new LinearLayout.LayoutParams(-1,0,1));
        setContentView(root);
        initLocal();showLocal();local.loadUrl(ASSET);
    }
    private void showMoreMenu(){
        if(portal==null)return;
        PopupMenu menu=new PopupMenu(this,modeButton);
        menu.getMenu().add(0,1,0,"刷新当前页");
        menu.getMenu().add(0,2,1,"网页后退");
        menu.getMenu().add(0,3,2,"清除教务会话");
        menu.setOnMenuItemClickListener(item->{
            if(portal==null)return true;
            if(item.getItemId()==1)portal.reload();
            else if(item.getItemId()==2){if(portal.canGoBack())portal.goBack();else toast("已在第一页");}
            else if(item.getItemId()==3)clearSession();
            return true;
        });
        menu.show();
    }
    private void loadPortalUrl(String url){
        if(portal==null){showPortal(url);return;}
        portal.loadUrl(url);
    }
    private void captureSessionId(String url){
        if(url==null)return;
        Uri u=Uri.parse(url);
        if(!official(u)||!"fdjwgl.fudan.edu.cn".equalsIgnoreCase(u.getHost()))return;
        Matcher m=STUDENT_ID_URL.matcher(url);
        if(m.find())sessionStudentId=m.group(1);
    }
    private void updatePortalHeader(String url){
        captureSessionId(url);
        Uri u=url==null?null:Uri.parse(url);
        String host=u!=null&&u.getHost()!=null?u.getHost().toLowerCase(Locale.ROOT):"";
        String path=u!=null&&u.getPath()!=null?u.getPath():"";
        String title="复旦官方教务";
        boolean isHome="ehall.fudan.edu.cn".equals(host);
        boolean isCourse=path.contains("/course-table");
        boolean isExam=path.contains("/exam-arrange");
        boolean isProgram=path.contains("/program-completion-preview");
        boolean isGrade=path.contains("/grade/sheet");
        boolean isElearning="elearning.fudan.edu.cn".equals(host);
        if(isHome)title="复旦教学门户";
        else if(isElearning)title="复旦 eLearning";
        else if(isCourse)title="个人课表";
        else if(isExam)title="考试信息";
        else if(isProgram)title="计划完成情况";
        else if(isGrade)title="学生成绩单";
        else if(host.contains("uis.fudan.edu.cn")||host.contains("id.fudan.edu.cn"))title="复旦统一身份认证";
        portalTitle.setText(title);
        String safePath=path.replaceAll("/\\d+(?=/|$)","/:id");
        address.setText(host.isEmpty()?"仅允许 HTTPS 复旦官方域名":host+safePath);
        styleChip(chipHome,isHome);styleChip(chipCourse,isCourse);styleChip(chipExam,isExam);
        styleChip(chipProgram,isProgram);styleChip(chipGrade,isGrade);styleChip(chipElearning,isElearning);
        setImportEnabled(!reading&&readable(u));
    }
    private void initLocal(){
        WebSettings s=local.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setBlockNetworkLoads(true);s.setAllowFileAccess(false);s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
        local.addJavascriptInterface(new LocalBridge(),"AndroidLocal");
        local.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){if(r.isForMainFrame()&&!ASSET.equals(r.getUrl().toString())){toast("联网请使用教务导入入口");return true;}return !r.getUrl().toString().startsWith("file:///android_asset/");}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){String u=r.getUrl().toString();if(!u.startsWith("file:///android_asset/"))return blocked();return null;}
        });
        local.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(chooser!=null)chooser.onReceiveValue(null);chooser=callback;
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);intent.setType("*/*");intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/json","text/plain","application/octet-stream"});
                try{startActivityForResult(intent,OPEN_JSON);return true;}catch(Exception e){chooser.onReceiveValue(null);chooser=null;toast("无法打开系统文件选择器");return true;}
            }
        });
    }
    private boolean official(Uri u){
        if(u==null||!"https".equalsIgnoreCase(u.getScheme()))return false;
        String h=u.getHost();if(h==null)return false;h=h.toLowerCase(Locale.ROOT);
        return h.equals("fudan.edu.cn")||h.endsWith(".fudan.edu.cn");
    }
    private boolean readable(Uri u){
        return official(u)&&"fdjwgl.fudan.edu.cn".equalsIgnoreCase(u.getHost())&&((u.getPath()!=null&&u.getPath().startsWith("/student"))||(u.getFragment()!=null&&u.getFragment().contains("/student/")));
    }
    private WebResourceResponse blocked(){
        return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
    }
    private void setPortalMode(){
        WebSettings s=portal.getSettings();if(originalUA.isEmpty())originalUA=s.getUserAgentString();
        String ua=originalUA;
        if(desktopMode){
            Matcher m=Pattern.compile("Chrome/([0-9.]+)").matcher(originalUA);
            String version=m.find()?m.group(1):"120.0.0.0";
            ua="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/"+version+" Safari/537.36";
        }
        s.setUserAgentString(ua);s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);
        s.setBuiltInZoomControls(true);s.setDisplayZoomControls(false);
        if(modeButton!=null)modeButton.setText(desktopMode?"桌面版":"手机版");
    }
    private void toggleMode(){if(portal==null)return;desktopMode=!desktopMode;setPortalMode();portal.reload();toast(desktopMode?"已切换桌面版":"已切换手机版");}
    private void initPortal(){
        WebSettings s=portal.getSettings();setPortalMode();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setSaveFormData(false);
        portal.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        CookieManager.getInstance().setAcceptCookie(true);CookieManager.getInstance().setAcceptThirdPartyCookies(portal,false);
        // No JavaScript bridge is installed in the network-facing WebView.
        portal.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){if(!official(r.getUrl())){runOnUiThread(()->toast("已阻止非复旦域名或非 HTTPS 页面"));return true;}return false;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return official(r.getUrl())?null:blocked();}
            @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){
                updatePortalHeader(url);setImportEnabled(false);
                if(!official(Uri.parse(url))){v.stopLoading();toast("已阻止非官方地址跳转");}
            }
            @Override public void onPageFinished(WebView v,String url){updatePortalHeader(url);}
            @Override public void doUpdateVisitedHistory(WebView v,String url,boolean reload){updatePortalHeader(url);}
            @Override public void onReceivedSslError(WebView v,SslErrorHandler handler,android.net.http.SslError error){handler.cancel();toast("证书验证失败，已停止访问");}
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){if(req.isForMainFrame())toast("教务访问失败，请检查网络或在系统浏览器中自行登录");}
        });
        portal.setWebChromeClient(new WebChromeClient(){
            @Override public void onProgressChanged(WebView view,int newProgress){
                if(progressBar==null)return;
                if(newProgress>=100){progressBar.setVisibility(View.GONE);}
                else{progressBar.setVisibility(View.VISIBLE);progressBar.setProgress(newProgress);}
            }
        });
    }
    private void showLocal(){
        isPortal=false;reading=false;sessionStudentId=null;
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        if(portal!=null){portal.stopLoading();portal.getSettings().setBlockNetworkLoads(true);container.removeView(portal);portal.destroy();portal=null;}
        portalBar.setVisibility(View.GONE);local.setVisibility(View.VISIBLE);
    }
    private void showPortal(){showPortal(COURSE);}
    private void showPortal(String initialUrl){
        if(isPortal&&portal!=null)return;
        isPortal=true;getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        local.setVisibility(View.GONE);portalBar.setVisibility(View.VISIBLE);
        portal=new WebView(this);container.addView(portal,new FrameLayout.LayoutParams(-1,-1));
        initPortal();updatePortalHeader(initialUrl);portal.loadUrl(initialUrl);
    }
    private void openDynamicPage(String pathSegment,String directPrefix,String fallbackTip){
        if(portal==null){
            showPortal(ENTRY);toast(fallbackTip);return;
        }
        String currentUrl=portal.getUrl()==null?"":portal.getUrl();
        captureSessionId(currentUrl);
        Uri current=Uri.parse(currentUrl);
        if(readable(current)&&current.getPath()!=null&&current.getPath().contains(pathSegment)){
            toast("已在目标页面，加载完成后点击「读取当前页」");return;
        }
        if(sessionStudentId!=null){
            portal.loadUrl(directPrefix+sessionStudentId);return;
        }
        final WebView currentPortal=portal;
        String js="(function(){const links=Array.from(document.querySelectorAll('a[href]')).map(a=>{try{return new URL(a.href,location.href).href;}catch(e){return '';}}).filter(Boolean);const direct=links.find(h=>h.startsWith('https://fdjwgl.fudan.edu.cn/student/for-std/"+pathSegment+"'));if(direct)return JSON.stringify({url:direct});for(const h of links){const m=h.match(/^https:\\/\\/fdjwgl\\.fudan\\.edu\\.cn\\/student\\/for-std\\/(?:course-table|exam-arrange|program-completion-preview|grade\\/sheet)\\/(?:info|new-info|semester-index)\\/(\\d+)(?:\\/|$|\\?)/);if(m)return JSON.stringify({id:m[1]});}return '{}';})()";
        portal.evaluateJavascript(js,result->{
            if(portal!=currentPortal)return;
            try{
                Object decoded=new JSONTokener(result).nextValue();
                JSONObject obj=new JSONObject(String.valueOf(decoded));
                String url=obj.optString("url","");
                if(!url.isEmpty()){
                    Uri uri=Uri.parse(url);
                    if(readable(uri)&&uri.getPath()!=null&&uri.getPath().contains(pathSegment)){portal.loadUrl(uri.toString());return;}
                }
                String id=obj.optString("id","");
                if(id.matches("\\d+")){sessionStudentId=id;portal.loadUrl(directPrefix+id);return;}
            }catch(Exception ignored){}
            portal.loadUrl(ENTRY);toast(fallbackTip);
        });
    }
    private void openProgramPage(){
        if(!desktopMode){desktopMode=true;if(portal!=null)setPortalMode();}
        openDynamicPage("program-completion-preview",PROGRAM_PREFIX,"培养方案完成情况仅支持桌面版查询：请在教学门户点击「计划完成情况」，展开全部课程组后点击「读取当前页」");
    }
    private void openExamPage(){
        openDynamicPage("exam-arrange",EXAM_PREFIX,"请在教学门户点击「考试信息」，加载完成后点击「读取当前页」");
    }
    private void openGradePage(){
        openDynamicPage("grade/sheet",GRADE_PREFIX,"请在教学门户点击「学生成绩单」，加载完成后点击「读取当前页」");
    }
    private void clearSession(){
        new AlertDialog.Builder(this).setTitle("清除教务会话").setMessage("清除内置浏览器登录 Cookie 和缓存；本地 GPA 数据不受影响。").setNegativeButton("取消",null).setPositiveButton("清除",(d,w)->{
            sessionStudentId=null;
            portal.stopLoading();portal.clearHistory();portal.clearCache(true);WebStorage.getInstance().deleteAllData();CookieManager.getInstance().removeAllCookies(v->{CookieManager.getInstance().flush();if(!isFinishing()&&isPortal&&portal!=null)portal.loadUrl(ENTRY);});
        }).show();
    }
    private String asset(String file)throws IOException{try(InputStream in=getAssets().open(file)){ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);return out.toString("UTF-8");}}
    private void capture(){
        if(reading||portal==null||portal.getUrl()==null||!readable(Uri.parse(portal.getUrl()))){toast("请先在教学门户打开课表、成绩单、考试信息或计划完成情况后再读取");return;}
        reading=true;setImportEnabled(false);final WebView activePortal=portal;
        try{
            // Only on user tap, only on trusted student-facing page. Extract table fields; no credentials or cookies.
            String js="(function(){"+asset("calendar-data.js")+"\n"+asset("schedule-core.js")+"\n"+asset("gpa-core.js")+"\n"+asset("parser-core.js")+"\n"+asset("grade-parser.js")+"\n"+asset("schedule-parser.js")+"\n"+asset("exam-parser.js")+"\n"+asset("geometry-parser.js")+"\n"+asset("program-core.js")+"\nreturn JSON.stringify("+asset("capture.js").trim().replaceFirst(";\\s*$","")+");})()";
            activePortal.evaluateJavascript(js,raw->{if(portal!=activePortal||!isPortal)return;reading=false;setImportEnabled(readable(Uri.parse(portal.getUrl()==null?"":portal.getUrl())));try{
                Object val=new JSONTokener(raw).nextValue();if(!(val instanceof String))throw new JSONException("页面尚未加载完成");
                JSONObject parsed=new JSONObject((String)val);JSONArray records=parsed.optJSONArray("courses");JSONArray schedule=parsed.optJSONArray("schedule");JSONArray exams=parsed.optJSONArray("exams");JSONArray warnings=parsed.optJSONArray("warnings");JSONObject program=parsed.optJSONObject("program");
                String warn="";if(warnings!=null&&warnings.length()>0){StringBuilder b=new StringBuilder();for(int i=0;i<Math.min(warnings.length(),10);i++)b.append("\n• ").append(warnings.optString(i));warn=b.toString();}
                if((records==null||records.length()==0)&&(schedule==null||schedule.length()==0)&&(exams==null||exams.length()==0)&&program==null){String info="未识别到课程、成绩、课表、考核或培养方案。"+warn+"\n\n诊断："+parsed.optJSONObject("diagnostics");new AlertDialog.Builder(this).setTitle("读取诊断").setMessage(info).setNegativeButton("关闭",null).setPositiveButton("复制诊断",(d,w)->{android.content.ClipboardManager cb=(android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE);cb.setPrimaryClip(android.content.ClipData.newPlainText("解析诊断",info));toast("已复制诊断");}).show();return;}if(records==null)records=new JSONArray();
                double credits=0;for(int i=0;i<records.length();i++)credits+=records.getJSONObject(i).optDouble("c",0);
                JSONArray progCourses=program!=null?program.optJSONArray("courses"):null;JSONArray progGroups=program!=null?program.optJSONArray("groups"):null;
                String summary=program!=null?"识别培养方案："+(progCourses==null?0:progCourses.length())+" 门去重课程、"+(progGroups==null?0:progGroups.length())+" 个审核条目。确认后替换本地培养方案快照，不影响成绩和课表。"+warn:"识别 "+records.length()+" 门课程，"+credits+" 学分，"+(schedule==null?0:schedule.length())+" 项课表安排，"+(exams==null?0:exams.length())+" 项考试与截止。请核对数量、周次和地点。确认后合并到本地。"+warn;
                new AlertDialog.Builder(this).setTitle("确认导入").setMessage(summary).setNegativeButton("取消",null).setNeutralButton("复制诊断",(d,w)->{android.content.ClipboardManager cb=(android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE);cb.setPrimaryClip(android.content.ClipData.newPlainText("解析诊断",String.valueOf(parsed.optJSONObject("diagnostics"))));toast("诊断已复制，可发给开发者");}).setPositiveButton("导入",(d,w)->{showLocal();local.evaluateJavascript("window.mobileImport("+JSONObject.quote(parsed.toString())+").catch(e=>alert(e.message))",null);}).show();
            }catch(Exception e){toast("读取失败："+e.getClass().getSimpleName()+"。请确认课程明细表已加载，或切换桌面版。");}});
        }catch(Exception e){reading=false;setImportEnabled(true);toast("读取组件失败");}
    }
    private void confirmFormatLocal(){
        new AlertDialog.Builder(this).setTitle("一键格式化")
            .setMessage("将永久清空本机所有学期、课程、成绩、课表、考试、培养方案及设置，并退出内置教务登录。已手动导出的备份和学校教务系统记录不受影响。建议先返回“我的”导出备份。")
            .setNegativeButton("取消",null).setPositiveButton("继续",(d,w)->new AlertDialog.Builder(this)
                .setTitle("再次确认：永久清空")
                .setMessage("此操作无法撤销。确认恢复本应用的初始状态？")
                .setNegativeButton("取消",null).setPositiveButton("永久清空",(d2,w2)->formatLocalConfirmed()).show()).show();
    }
    private void formatLocalConfirmed(){
        ReminderScheduler.cancelAll(this);
        ElearningSync.clearAll(this);
        if(!getSharedPreferences(PREF,MODE_PRIVATE).edit().clear().commit()){toast("清空失败，未完成格式化");return;}
        pendingExport=null;desktopMode=true;originalUA="";sessionStudentId=null;
        showLocal();
        local.setVisibility(View.INVISIBLE);local.stopLoading();local.clearCache(true);local.clearHistory();WebStorage.getInstance().deleteAllData();
        CookieManager.getInstance().removeAllCookies(value->{CookieManager.getInstance().flush();if(!isFinishing()&&local!=null){local.loadUrl(ASSET);local.setVisibility(View.VISIBLE);toast("已清空本机数据，恢复初始状态");}});
    }
    public final class LocalBridge{
        @JavascriptInterface public void openPortal(){runOnUiThread(()->showPortal());}
        @JavascriptInterface public void openExamPortal(){runOnUiThread(()->openExamPage());}
        @JavascriptInterface public void openProgramPortal(){runOnUiThread(()->openProgramPage());}
        @JavascriptInterface public void openGradePortal(){runOnUiThread(()->openGradePage());}
        @JavascriptInterface public void formatLocal(){runOnUiThread(()->confirmFormatLocal());}
        @JavascriptInterface public String getReminderStatus(){
            try{
                JSONObject o=new JSONObject();
                o.put("permission",ReminderScheduler.hasNotificationPermission(MainActivity.this));
                o.put("exactAlarm",ReminderScheduler.canExactAlarm(MainActivity.this));
                o.put("sdk",Build.VERSION.SDK_INT);
                return o.toString();
            }catch(Exception e){return "{\"permission\":false,\"exactAlarm\":false,\"sdk\":0}";}
        }
        @JavascriptInterface public void requestReminderPermission(){
            runOnUiThread(()->{
                ReminderScheduler.ensureChannel(MainActivity.this);
                if(Build.VERSION.SDK_INT>=33&&!ReminderScheduler.hasNotificationPermission(MainActivity.this)){
                    requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},REQ_NOTIFY);
                }else{
                    try{
                        Intent i=new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                        i.putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName());
                        startActivity(i);
                    }catch(Exception e){toast("请在系统设置中开启通知权限");}
                }
            });
        }
        @JavascriptInterface public void openExactAlarmSettings(){
            runOnUiThread(()->{
                if(Build.VERSION.SDK_INT>=31){
                    try{
                        Intent i=new Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName()));
                        startActivity(i);
                    }catch(Exception e){toast("请在系统设置中允许闹钟与提醒");}
                }
            });
        }
        @JavascriptInterface public int syncReminders(boolean enabled,String itemsJson){
            return ReminderScheduler.syncAndSchedule(MainActivity.this,enabled,itemsJson);
        }
        @JavascriptInterface public boolean sendTestNotification(String leadLabel){
            String label=leadLabel==null||leadLabel.trim().isEmpty()?"30 分钟":leadLabel.trim();
            return ReminderScheduler.showNotification(MainActivity.this,9999,"复旦绩点助手 · 测试提醒","通知通道正常，将在上课及考试前 "+label+" 本地提醒你。");
        }
        @JavascriptInterface public String getElearningStatus(){return ElearningSync.getStatusJson(MainActivity.this);}
        @JavascriptInterface public void saveElearningToken(String token){
            ElearningSync.saveToken(MainActivity.this,token);
            runOnUiThread(()->runElearningSyncAsync(false));
        }
        @JavascriptInterface public void setElearningAuto(boolean auto,int hours){
            ElearningSync.setAutoConfig(MainActivity.this,auto,hours);
        }
        @JavascriptInterface public void clearElearningToken(){
            ElearningSync.clearAll(MainActivity.this);
        }
        @JavascriptInterface public void syncElearningNow(){
            runOnUiThread(()->runElearningSyncAsync(false));
        }
        @JavascriptInterface public void openElearningSettings(){
            runOnUiThread(()->{
                showPortal(ElearningSync.SETTINGS_URL);
                toast("登录后下拉找到「允许添加的外部服务 → 新建访问许可证」，生成并复制令牌后返回「我的」粘贴");
            });
        }
        @JavascriptInterface public String readState(){return getSharedPreferences(PREF,MODE_PRIVATE).getString("state","");}
        @JavascriptInterface public void saveState(String json){if(json==null||json.length()>4000000)throw new IllegalArgumentException("备份过大");try{JSONObject o=new JSONObject(json);if(!o.has("terms"))throw new JSONException("invalid");getSharedPreferences(PREF,MODE_PRIVATE).edit().putString("state",json).apply();}catch(JSONException e){throw new IllegalArgumentException("无效状态");}}
        @JavascriptInterface public void exportJson(String json){runOnUiThread(()->{pendingExport=json;Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.setType("application/json");i.addCategory(Intent.CATEGORY_OPENABLE);i.putExtra(Intent.EXTRA_TITLE,"fudan-gpa-backup.json");try{startActivityForResult(i,EXPORT_JSON);}catch(Exception e){toast("系统无法创建文件");}});}
    }
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode==OPEN_JSON){if(chooser!=null){chooser.onReceiveValue(resultCode==RESULT_OK&&data!=null&&data.getData()!=null?new Uri[]{data.getData()}:null);chooser=null;}}
        else if(requestCode==EXPORT_JSON&&resultCode==RESULT_OK&&data!=null&&data.getData()!=null&&pendingExport!=null){try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){out.write(pendingExport.getBytes(StandardCharsets.UTF_8));toast("备份已保存");}catch(Exception e){toast("备份保存失败");}finally{pendingExport=null;}}
    }
    @Override public void onRequestPermissionsResult(int requestCode,String[] permissions,int[] grantResults){
        super.onRequestPermissionsResult(requestCode,permissions,grantResults);
        if(requestCode==REQ_NOTIFY&&local!=null){
            local.evaluateJavascript("window.onReminderStatusChanged&&window.onReminderStatusChanged()",null);
        }
    }
    private void runElearningSyncAsync(boolean notifyNew){
        if(elearningSyncing)return;
        elearningSyncing=true;
        new Thread(()->{
            JSONObject res=ElearningSync.syncNow(getApplicationContext(),notifyNew);
            runOnUiThread(()->{
                elearningSyncing=false;
                if(!isFinishing()&&local!=null){
                    local.evaluateJavascript("window.onElearningSynced&&window.onElearningSynced("+JSONObject.quote(res.toString())+")",null);
                }
            });
        }).start();
    }
    @Override protected void onResume(){
        super.onResume();
        if(!isPortal&&local!=null){
            local.evaluateJavascript("window.onReminderStatusChanged&&window.onReminderStatusChanged()",null);
            if(ElearningSync.shouldAutoRefreshOnResume(this))runElearningSyncAsync(false);
        }
    }
    @Override public void onBackPressed(){if(isPortal&&portal!=null&&portal.canGoBack()){portal.goBack();return;}if(isPortal){showLocal();return;}super.onBackPressed();}
}
