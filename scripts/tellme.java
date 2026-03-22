import javax.swing.*;

public class tellme {
    public static void main(String[] args) {
        // Get the initial text from command-line arguments, if any are provided
        String defaultText = (args.length > 0) ? args[0] : "";

        try {
            // Set the Look and Feel to match the OS (Windows, Mac, or Linux/GTK)
            UIManager.setLookAndFeel(UIManager.getSystemLookAndFeelClassName());
        } catch (Exception e) {
        }

        // Create a JTextArea for multi-line input
        JTextArea textArea = new JTextArea(defaultText, 4, 40);
        textArea.setLineWrap(true);
        textArea.setWrapStyleWord(true);
        JScrollPane scrollPane = new JScrollPane(textArea);

        Timer timer = new Timer(100, e -> {
            textArea.requestFocus();
            textArea.requestFocusInWindow();
            textArea.requestFocus();
        });
        timer.setRepeats(false);
        timer.start();

        // Display the label and JTextArea in a confirm dialog
        Object[] message = {
                "Wassup? (try dictation)",
                scrollPane
        };

        String[] options = { "Over to you", "Nothing to say" };
        int result = JOptionPane.showOptionDialog(
                null,
                message,
                "Yo!",
                JOptionPane.YES_NO_OPTION,
                JOptionPane.PLAIN_MESSAGE,
                null,
                options,
                options[0]);

        // If the user clicked "Over to you", print the entered text
        if (result == JOptionPane.YES_OPTION) {
            System.out.println(textArea.getText());
        }

        // Ensure the Java application terminates properly after the dialog is closed
        System.exit(0);
    }
}
