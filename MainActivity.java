package dev.remiby.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import java.io.*;

public final class MainActivity extends Activity {
  static final String HOME = "https://remiby.stenya61.workers.dev/";
  private WebView page;
  private PermissionRequest pending;
  private volatile boolean offline;

  private boolean trusted(Uri u) {
    return "https".equals(u.getScheme()) && "remiby.stenya61.workers.dev".equals(u.getEncodedAuthority());
  }
  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    page = new WebView(this);
    setContentView(page);
    page.setOnApplyWindowInsetsListener((v,insets)->{
      int l=insets.getSystemWindowInsetLeft(), t=insets.getSystemWindowInsetTop();
      int r=insets.getSystemWindowInsetRight(), b=insets.getSystemWindowInsetBottom();
      if(android.os.Build.VERSION.SDK_INT>=30){
        android.graphics.Insets safe=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.ime()|WindowInsets.Type.displayCutout());
        l=safe.left;t=safe.top;r=safe.right;b=safe.bottom;
      }
      ((View)v.getParent()).setPadding(l,t,r,b);
      return insets;
    });
    WebSettings settings=page.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setAllowContentAccess(false);
    settings.setAllowFileAccess(false);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    settings.setUserAgentString(settings.getUserAgentString()+" RemibyAndroid/56");
    page.setWebChromeClient(new WebChromeClient(){
      @Override public void onPermissionRequest(PermissionRequest req){
        String[] res=req.getResources();
        if(pending!=null||!trusted(req.getOrigin())||res.length!=1||!PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res[0])){
          req.deny();return;
        }
        if(checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)req.grant(res);
        else{
          pending=req;
          requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO},7);
        }
      }
      @Override public void onPermissionRequestCanceled(PermissionRequest req){if(req==pending)pending=null;}
    });
    page.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){
        Uri u=req.getUrl();
        if("remiby-share".equals(u.getScheme()) && "invite".equals(u.getHost())){
          String path=u.getPath();
          if(req.isForMainFrame() && req.hasGesture() && w.getUrl()!=null && trusted(Uri.parse(w.getUrl())) &&
             path!=null && path.matches("/[A-Za-z0-9_-]{22}")){
            Intent share=new Intent(Intent.ACTION_SEND).setType("text/plain")
                .putExtra(Intent.EXTRA_TEXT,HOME+"family#share="+path.substring(1));
            startActivity(Intent.createChooser(share,null));
          }
          return true;
        }
        if(trusted(u)&&"/connect".equals(u.getPath())&&req.isForMainFrame()){
          CookieManager.getInstance().flush();
          try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(android.content.ActivityNotFoundException ignored){}
          return true;
        }
        if(trusted(u))return false;
        if(req.isForMainFrame()&&req.hasGesture()&&"https".equals(u.getScheme())){
          try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(android.content.ActivityNotFoundException ignored){}
        }
        return true;
      }
      @Override public void onPageFinished(WebView w,String url){
        if(trusted(Uri.parse(url)))w.evaluateJavascript("document.documentElement.classList.add('androidApp')",null);
      }
      @Override public void onReceivedError(WebView w,WebResourceRequest req,WebResourceError error){
        if(!offline&&req.isForMainFrame()&&HOME.equals(req.getUrl().toString())){
          offline=true;
          w.post(()->w.loadUrl(HOME+"?bundled"));
        }
      }
      @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest req){
        Uri uri=req.getUrl();
        if(!offline||!trusted(uri)||!"GET".equals(req.getMethod()))return null;
        String file=uri.getPath().substring(1);
        if(file.isEmpty())file="index.html";
        if(!file.matches("index[.]html|languages[.]js|app-[0-9]+[.]js|style-[0-9]+[.]css|192[.]png|512[.]png|app[.]webmanifest"))return null;
        String mime=file.endsWith(".js")?"application/javascript":file.endsWith(".css")?"text/css":file.endsWith(".png")?"image/png":file.endsWith(".html")?"text/html":"application/manifest+json";
        try{return new WebResourceResponse(mime,"UTF-8",getAssets().open(file));}
        catch(IOException e){return null;}
      }
    });
    openIntent(getIntent());
  }
  @Override protected void onNewIntent(Intent intent){
    super.onNewIntent(intent);
    if(intent.getData()!=null)openIntent(intent);
  }
  private void openIntent(Intent intent){
    Uri uri=intent.getData();
    if(uri!=null&&"remiby".equals(uri.getScheme())&&"signin".equals(uri.getHost())&&uri.getPath()!=null&&uri.getPath().matches("/[0-9a-f-]{36}")){
      page.loadUrl(HOME+"?account#finish="+uri.getLastPathSegment());
    }else if(page.getUrl()==null)page.loadUrl(HOME);
  }
  @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] grants){
    super.onRequestPermissionsResult(code,permissions,grants);
    if(code==7&&pending!=null){
      if(grants.length==1&&grants[0]==PackageManager.PERMISSION_GRANTED)pending.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
      else pending.deny();
      pending=null;
    }
  }
  @Override public void onBackPressed(){if(page.canGoBack())page.goBack();else super.onBackPressed();}
  @Override protected void onDestroy(){page.destroy();super.onDestroy();}
}