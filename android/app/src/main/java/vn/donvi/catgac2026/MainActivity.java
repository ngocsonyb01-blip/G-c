package vn.donvi.catgac2026;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(GoogleSignInPlugin.class);
    super.onCreate(savedInstanceState);
  }
}
